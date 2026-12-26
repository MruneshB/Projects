import 'package:flutter/services.dart';

import 'models.dart';

/// Where usage figures come from. The rest of the app does not care which one it gets.
abstract class UsageSource {
  bool get isDemo;

  /// Whether the phone lets this app read usage. Always true for sample data.
  Future<bool> hasAccess();

  Future<void> openAccessSettings();

  Future<void> askToNotify();

  Future<List<AppUsage>> load();

  /// Sends a notification unless one with this key was already sent today.
  Future<void> notifyOnce(String key, String title, String body);
}

/// Built-in sample figures, used by the web demo and by "Try with sample data".
/// The apps are made up.
class DemoSource implements UsageSource {
  DemoSource() {
    reset();
  }

  static const _start = <String, (String, List<int>, int)>{
    // id: (name, last seven days in minutes, share of each simulated hour in percent)
    'demo.loopgram': ('Loopgram', [62, 48, 75, 51, 90, 66, 41], 30),
    'demo.tubebox': ('TubeBox', [40, 95, 30, 58, 120, 84, 52], 28),
    'demo.chatter': ('Chatter', [35, 28, 44, 39, 31, 47, 26], 14),
    'demo.pixelquest': ('Pixel Quest', [0, 45, 20, 0, 70, 110, 18], 12),
    'demo.browser': ('Web Browser', [22, 31, 18, 27, 25, 14, 12], 8),
    'demo.tunes': ('Tunes', [15, 10, 25, 12, 8, 30, 9], 4),
    'demo.mail': ('Mail', [12, 14, 9, 16, 11, 3, 6], 3),
    'demo.maps': ('Maps', [5, 0, 18, 4, 0, 22, 2], 1),
  };

  final Map<String, List<int>> _weeks = {};

  void reset() {
    _weeks
      ..clear()
      ..addAll({for (final entry in _start.entries) entry.key: [...entry.value.$2]});
  }

  /// Pretends another stretch of phone use has gone by.
  void simulate(int minutes) {
    for (final entry in _start.entries) {
      _weeks[entry.key]!.last += (minutes * entry.value.$3 / 100).round();
    }
  }

  @override
  bool get isDemo => true;

  @override
  Future<bool> hasAccess() async => true;

  @override
  Future<void> openAccessSettings() async {}

  @override
  Future<void> askToNotify() async {}

  @override
  Future<List<AppUsage>> load() async => [
        for (final entry in _start.entries) AppUsage(id: entry.key, name: entry.value.$1, week: [..._weeks[entry.key]!]),
      ];

  @override
  Future<void> notifyOnce(String key, String title, String body) async {}
}

/// Real figures from Android, through the Kotlin code in MainActivity.kt.
class AndroidSource implements UsageSource {
  static const _channel = MethodChannel('pause/usage');

  @override
  bool get isDemo => false;

  @override
  Future<bool> hasAccess() async => await _channel.invokeMethod<bool>('hasAccess') ?? false;

  @override
  Future<void> openAccessSettings() => _channel.invokeMethod('openAccessSettings');

  @override
  Future<void> askToNotify() => _channel.invokeMethod('askToNotify');

  @override
  Future<List<AppUsage>> load() async {
    final rows = await _channel.invokeListMethod<Map<Object?, Object?>>('usage') ?? [];
    return [
      for (final row in rows)
        AppUsage(id: row['id'] as String, name: row['name'] as String, week: (row['week'] as List<Object?>).cast<int>()),
    ];
  }

  @override
  Future<void> notifyOnce(String key, String title, String body) => _channel.invokeMethod('notifyOnce', {'key': key, 'title': title, 'body': body});
}
