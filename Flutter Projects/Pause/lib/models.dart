import 'package:flutter/material.dart';

/// The id used for "all apps together" wherever an app id is expected.
const totalId = '__total';

/// One app and how long it was used on each of the last seven days.
class AppUsage {
  const AppUsage({required this.id, required this.name, required this.week});

  final String id;
  final String name;

  /// Minutes per day, oldest first. The last entry is today.
  final List<int> week;

  int get minutes => week.last;

  int get dailyAverage => (week.reduce((a, b) => a + b) / week.length).round();

  /// A steady colour for the app, worked out from its id.
  Color get colour {
    var hash = 7;
    for (final unit in id.codeUnits) {
      hash = (hash * 31 + unit) % 360;
    }
    return HSLColor.fromAHSL(1, hash.toDouble(), 0.55, 0.52).toColor();
  }
}

enum WarningKind { near, over }

/// A warning the app has raised, kept for the Warnings screen.
class WarningEntry {
  const WarningEntry({required this.time, required this.appId, required this.appName, required this.kind, required this.minutes, required this.limit});

  final DateTime time;
  final String appId;
  final String appName;
  final WarningKind kind;
  final int minutes;
  final int limit;

  Map<String, dynamic> toJson() => {'time': time.toIso8601String(), 'appId': appId, 'appName': appName, 'kind': kind.name, 'minutes': minutes, 'limit': limit};

  static WarningEntry fromJson(Map<String, dynamic> json) => WarningEntry(
        time: DateTime.parse(json['time'] as String),
        appId: json['appId'] as String,
        appName: json['appName'] as String,
        kind: WarningKind.values.byName(json['kind'] as String),
        minutes: json['minutes'] as int,
        limit: json['limit'] as int,
      );
}

class Settings {
  const Settings({this.theme = ThemeMode.system, this.threshold = 0.8, this.quietOn = false, this.quietStart = 22, this.quietEnd = 7, this.totalLimit = 180});

  final ThemeMode theme;

  /// Share of a limit (0.5 to 0.95) at which the early warning is sent.
  final double threshold;

  /// During quiet hours warnings are recorded but no notification is sent.
  final bool quietOn;
  final int quietStart;
  final int quietEnd;

  /// Daily limit for all apps together, in minutes. Zero means no limit.
  final int totalLimit;

  Settings copyWith({ThemeMode? theme, double? threshold, bool? quietOn, int? quietStart, int? quietEnd, int? totalLimit}) => Settings(
        theme: theme ?? this.theme,
        threshold: threshold ?? this.threshold,
        quietOn: quietOn ?? this.quietOn,
        quietStart: quietStart ?? this.quietStart,
        quietEnd: quietEnd ?? this.quietEnd,
        totalLimit: totalLimit ?? this.totalLimit,
      );

  bool isQuiet(DateTime time) {
    if (!quietOn || quietStart == quietEnd) return false;
    final hour = time.hour;
    return quietStart < quietEnd ? hour >= quietStart && hour < quietEnd : hour >= quietStart || hour < quietEnd;
  }

  Map<String, dynamic> toJson() => {'theme': theme.name, 'threshold': threshold, 'quietOn': quietOn, 'quietStart': quietStart, 'quietEnd': quietEnd, 'totalLimit': totalLimit};

  static Settings fromJson(Map<String, dynamic> json) => Settings(
        theme: ThemeMode.values.byName(json['theme'] as String? ?? 'system'),
        threshold: (json['threshold'] as num? ?? 0.8).toDouble(),
        quietOn: json['quietOn'] as bool? ?? false,
        quietStart: json['quietStart'] as int? ?? 22,
        quietEnd: json['quietEnd'] as int? ?? 7,
        totalLimit: json['totalLimit'] as int? ?? 180,
      );
}

/// "1h 20m", "45m" or "2h".
String formatMinutes(int minutes) {
  final hours = minutes ~/ 60;
  final rest = minutes % 60;
  if (hours == 0) return '${rest}m';
  return rest == 0 ? '${hours}h' : '${hours}h ${rest}m';
}

String dateKey(DateTime time) => '${time.year}-${time.month.toString().padLeft(2, '0')}-${time.day.toString().padLeft(2, '0')}';
