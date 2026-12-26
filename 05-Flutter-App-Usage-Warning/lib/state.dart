import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'models.dart';
import 'usage_source.dart';

/// Everything the screens show. It is replaced, never changed in place.
class AppState {
  const AppState({
    this.loading = true,
    this.demo = false,
    this.hasAccess = false,
    this.apps = const [],
    this.settings = const Settings(),
    this.limits = const {},
    this.extras = const {},
    this.history = const [],
    this.warned = const {},
    this.timeUp,
  });

  final bool loading;
  final bool demo;
  final bool hasAccess;

  /// Apps used in the last week, busiest today first.
  final List<AppUsage> apps;
  final Settings settings;

  /// Daily limit in minutes for each app id that has one.
  final Map<String, int> limits;

  /// Extra minutes granted today by "5 more minutes".
  final Map<String, int> extras;
  final List<WarningEntry> history;

  /// Warnings already raised today, such as "demo.tubebox:over".
  final Set<String> warned;

  /// Set when a limit has just been passed, so the "time's up" card can show.
  final WarningEntry? timeUp;

  int get totalMinutes => apps.fold(0, (sum, app) => sum + app.minutes);

  /// Today's limit for an app (or [totalId]), including any extra minutes. Null means no limit.
  int? limitFor(String id) {
    final base = id == totalId ? (settings.totalLimit > 0 ? settings.totalLimit : null) : limits[id];
    return base == null ? null : base + (extras[id] ?? 0);
  }

  AppState copyWith({
    bool? loading,
    bool? demo,
    bool? hasAccess,
    List<AppUsage>? apps,
    Settings? settings,
    Map<String, int>? limits,
    Map<String, int>? extras,
    List<WarningEntry>? history,
    Set<String>? warned,
    WarningEntry? timeUp,
    bool clearTimeUp = false,
  }) =>
      AppState(
        loading: loading ?? this.loading,
        demo: demo ?? this.demo,
        hasAccess: hasAccess ?? this.hasAccess,
        apps: apps ?? this.apps,
        settings: settings ?? this.settings,
        limits: limits ?? this.limits,
        extras: extras ?? this.extras,
        history: history ?? this.history,
        warned: warned ?? this.warned,
        timeUp: clearTimeUp ? null : timeUp ?? this.timeUp,
      );
}

final appProvider = NotifierProvider<AppController, AppState>(AppController.new);

class AppController extends Notifier<AppState> {
  /// Saved under this name. The Android background check reads the same entry (see LimitWorker.kt).
  static const _storeKey = 'pause.state';

  final DemoSource _demoSource = DemoSource();
  late UsageSource _source;
  bool _askedToNotify = false;

  bool get _onAndroid => !kIsWeb && defaultTargetPlatform == TargetPlatform.android;

  @override
  AppState build() {
    _source = _demoSource;
    Future.microtask(_start);
    return const AppState();
  }

  Future<void> _start() async {
    final prefs = await SharedPreferences.getInstance();
    final saved = prefs.getString(_storeKey);
    var next = state;
    var demo = !_onAndroid;
    if (saved != null) {
      final json = jsonDecode(saved) as Map<String, dynamic>;
      final sameDay = json['day'] == dateKey(DateTime.now());
      demo = demo || (json['demo'] as bool? ?? false);
      next = next.copyWith(
        settings: Settings.fromJson(json['settings'] as Map<String, dynamic>),
        limits: (json['limits'] as Map<String, dynamic>).cast<String, int>(),
        // The sample figures start afresh on every launch, so their warnings do too.
        history: demo ? [] : [for (final item in json['history'] as List<dynamic>) WarningEntry.fromJson(item as Map<String, dynamic>)],
        // "Warned today" and extra minutes start again each morning.
        extras: sameDay && !demo ? (json['extras'] as Map<String, dynamic>).cast<String, int>() : {},
        warned: sameDay && !demo ? {...(json['warned'] as List<dynamic>).cast<String>()} : {},
      );
    } else if (demo) {
      // A first visit to the demo starts with a few limits, so there is something to see.
      next = next.copyWith(limits: {'demo.loopgram': 60, 'demo.tubebox': 90, 'demo.pixelquest': 45});
    }
    _source = demo ? _demoSource : AndroidSource();
    state = next.copyWith(demo: demo);
    await refresh();
  }

  Future<void> _save() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(
      _storeKey,
      jsonEncode({
        'day': dateKey(DateTime.now()),
        'demo': state.demo,
        'settings': state.settings.toJson(),
        'limits': state.limits,
        'extras': state.extras,
        'warned': state.warned.toList(),
        'history': [for (final entry in state.history) entry.toJson()],
      }),
    );
  }

  /// Reads the latest figures, then raises any warnings that are now due.
  Future<void> refresh() async {
    final access = await _source.hasAccess();
    final apps = access ? await _source.load() : <AppUsage>[];
    apps.sort((a, b) => b.minutes.compareTo(a.minutes));
    state = state.copyWith(loading: false, hasAccess: access, apps: apps);
    if (access && !state.demo && !_askedToNotify) {
      _askedToNotify = true;
      await _source.askToNotify();
    }
    await _checkLimits();
  }

  Future<void> _checkLimits() async {
    final now = DateTime.now();
    final warned = {...state.warned};
    final fresh = <WarningEntry>[];
    final watched = [
      (totalId, 'All apps', state.totalMinutes),
      for (final app in state.apps) (app.id, app.name, app.minutes),
    ];
    for (final (id, name, minutes) in watched) {
      final limit = state.limitFor(id);
      if (limit == null) continue;
      final kind = minutes >= limit
          ? WarningKind.over
          : minutes >= limit * state.settings.threshold
              ? WarningKind.near
              : null;
      if (kind == null || warned.contains('$id:${kind.name}')) continue;
      warned.add('$id:${kind.name}');
      if (kind == WarningKind.over) warned.add('$id:near'); // no "nearly there" after "time's up"
      fresh.add(WarningEntry(time: now, appId: id, appName: name, kind: kind, minutes: minutes, limit: limit));
    }
    if (fresh.isEmpty) return;
    final over = fresh.where((entry) => entry.kind == WarningKind.over);
    state = state.copyWith(
      warned: warned,
      history: [...fresh.reversed, ...state.history].take(60).toList(),
      timeUp: over.isEmpty ? null : over.first,
    );
    await _save();
    if (state.settings.isQuiet(now)) return;
    for (final entry in fresh) {
      await _source.notifyOnce('${entry.appId}:${entry.kind.name}:${entry.limit}', warningTitle(entry), warningBody(entry));
    }
  }

  Future<void> setLimit(String id, int? minutes) async {
    final limits = {...state.limits};
    minutes == null ? limits.remove(id) : limits[id] = minutes;
    // A changed limit may be warned about afresh.
    final warned = {...state.warned}..removeWhere((key) => key.startsWith('$id:'));
    state = state.copyWith(limits: limits, warned: warned, extras: {...state.extras}..remove(id));
    await _save();
    await _checkLimits();
  }

  Future<void> updateSettings(Settings settings) async {
    final totalChanged = settings.totalLimit != state.settings.totalLimit;
    state = state.copyWith(
      settings: settings,
      warned: totalChanged ? ({...state.warned}..removeWhere((key) => key.startsWith('$totalId:'))) : null,
    );
    await _save();
    await _checkLimits();
  }

  /// "5 more minutes": raises today's limit a little and lets the warning fire again.
  Future<void> snooze(WarningEntry entry) async {
    final extra = entry.minutes - entry.limit + 5 + (state.extras[entry.appId] ?? 0);
    state = state.copyWith(
      extras: {...state.extras, entry.appId: extra},
      warned: {...state.warned}..remove('${entry.appId}:over'),
      clearTimeUp: true,
    );
    await _save();
  }

  void dismissTimeUp() => state = state.copyWith(clearTimeUp: true);

  Future<void> clearHistory() async {
    state = state.copyWith(history: []);
    await _save();
  }

  // Sample data

  Future<void> simulateHour() async {
    _demoSource.simulate(60);
    await refresh();
  }

  Future<void> resetDemo() async {
    _demoSource.reset();
    state = state.copyWith(warned: {}, extras: {}, history: [], clearTimeUp: true);
    await _save();
    await refresh();
  }

  /// On Android: switch between real usage and the sample figures.
  Future<void> useDemo(bool demo) async {
    _source = demo ? _demoSource : AndroidSource();
    state = state.copyWith(demo: demo, limits: {}, warned: {}, extras: {}, history: [], loading: true, clearTimeUp: true);
    await _save();
    await refresh();
  }

  bool get canUseRealData => _onAndroid;

  Future<void> openAccessSettings() => _source.openAccessSettings();

  Future<void> askToNotify() => _source.askToNotify();
}

String warningTitle(WarningEntry entry) => entry.kind == WarningKind.over ? 'Time’s up for ${entry.appName}' : '${entry.appName}: nearly at your limit';

String warningBody(WarningEntry entry) => entry.kind == WarningKind.over
    ? 'You have used ${formatMinutes(entry.minutes)} today. Your limit is ${formatMinutes(entry.limit)}.'
    : '${formatMinutes(entry.minutes)} used of ${formatMinutes(entry.limit)}. ${formatMinutes(entry.limit - entry.minutes)} left.';

/// Green while there is room, amber near the limit, red once it is passed.
Color usageColour(BuildContext context, int minutes, int? limit, double threshold) {
  if (limit == null) return Theme.of(context).colorScheme.primary;
  if (minutes >= limit) return Theme.of(context).colorScheme.error;
  return minutes >= limit * threshold ? const Color(0xFFE0922F) : const Color(0xFF2E9E6B);
}
