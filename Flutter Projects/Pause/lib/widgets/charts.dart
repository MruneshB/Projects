import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../models.dart';

/// A ring that fills as today's time approaches the limit.
class UsageRing extends StatelessWidget {
  const UsageRing({super.key, required this.minutes, required this.limit, required this.colour});

  final int minutes;
  final int? limit;
  final Color colour;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final share = limit == null ? 0.0 : minutes / limit!;
    return Semantics(
      label: limit == null ? '${formatMinutes(minutes)} of screen time today' : '${formatMinutes(minutes)} of screen time today, out of a limit of ${formatMinutes(limit!)}',
      child: ExcludeSemantics(
        child: TweenAnimationBuilder<double>(
          tween: Tween(end: share.clamp(0.0, 1.0)),
          duration: const Duration(milliseconds: 700),
          curve: Curves.easeOutCubic,
          builder: (context, value, _) => CustomPaint(
            painter: _RingPainter(value: value, colour: colour, track: theme.colorScheme.surfaceContainerHighest),
            child: SizedBox.square(
              dimension: 210,
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Text(formatMinutes(minutes), style: theme.textTheme.displaySmall?.copyWith(fontWeight: FontWeight.w700)),
                  Text(
                    limit == null ? 'today' : 'of ${formatMinutes(limit!)} today',
                    style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _RingPainter extends CustomPainter {
  _RingPainter({required this.value, required this.colour, required this.track});

  final double value;
  final Color colour;
  final Color track;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = (Offset.zero & size).deflate(11);
    final pen = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 16
      ..strokeCap = StrokeCap.round;
    canvas.drawArc(rect, 0, math.pi * 2, false, pen..color = track);
    if (value > 0) canvas.drawArc(rect, -math.pi / 2, math.pi * 2 * value, false, pen..color = colour);
  }

  @override
  bool shouldRepaint(_RingPainter old) => old.value != value || old.colour != colour || old.track != track;
}

/// Seven bars, one per day, with a dashed line at the daily limit.
class WeekChart extends StatelessWidget {
  const WeekChart({super.key, required this.week, required this.limit, required this.colour});

  final List<int> week;
  final int? limit;
  final Color colour;

  static const _days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final today = DateTime.now();
    final labels = [for (var back = week.length - 1; back >= 0; back--) _days[today.subtract(Duration(days: back)).weekday - 1]];
    return Semantics(
      label: 'Last seven days: ${[for (var i = 0; i < week.length; i++) '${labels[i]} ${formatMinutes(week[i])}'].join(', ')}',
      child: ExcludeSemantics(
        child: TweenAnimationBuilder<double>(
          tween: Tween(begin: 0, end: 1),
          duration: const Duration(milliseconds: 600),
          curve: Curves.easeOutCubic,
          builder: (context, grow, _) => CustomPaint(
            size: const Size(double.infinity, 190),
            painter: _WeekPainter(
              week: week,
              labels: labels,
              limit: limit,
              grow: grow,
              colour: colour,
              over: theme.colorScheme.error,
              ink: theme.colorScheme.onSurfaceVariant,
              line: theme.colorScheme.outline,
            ),
          ),
        ),
      ),
    );
  }
}

class _WeekPainter extends CustomPainter {
  _WeekPainter({required this.week, required this.labels, required this.limit, required this.grow, required this.colour, required this.over, required this.ink, required this.line});

  final List<int> week;
  final List<String> labels;
  final int? limit;
  final double grow;
  final Color colour;
  final Color over;
  final Color ink;
  final Color line;

  void _text(Canvas canvas, String text, Offset centre, {bool bold = false}) {
    final painter = TextPainter(
      text: TextSpan(text: text, style: TextStyle(color: ink, fontSize: 11, fontWeight: bold ? FontWeight.w700 : FontWeight.w400)),
      textDirection: TextDirection.ltr,
    )..layout();
    painter.paint(canvas, centre - Offset(painter.width / 2, painter.height / 2));
  }

  @override
  void paint(Canvas canvas, Size size) {
    const top = 18.0;
    final floor = size.height - 22;
    final tallest = math.max(week.reduce(math.max), limit ?? 0).clamp(30, 100000) * 1.1;
    final slot = size.width / week.length;
    final barWidth = math.min(slot * 0.5, 30.0);
    for (var i = 0; i < week.length; i++) {
      final x = slot * (i + 0.5);
      final height = (floor - top) * week[i] / tallest * grow;
      final isOver = limit != null && week[i] >= limit!;
      final isToday = i == week.length - 1;
      final paint = Paint()..color = (isOver ? over : colour).withValues(alpha: isToday ? 1 : 0.55);
      canvas.drawRRect(RRect.fromRectAndRadius(Rect.fromLTWH(x - barWidth / 2, floor - height, barWidth, height), const Radius.circular(6)), paint);
      _text(canvas, labels[i], Offset(x, size.height - 8), bold: isToday);
      if (week[i] > 0 && grow > 0.95) _text(canvas, formatMinutes(week[i]), Offset(x, floor - height - 9));
    }
    if (limit != null) {
      final y = floor - (floor - top) * limit! / tallest;
      final pen = Paint()
        ..color = line
        ..strokeWidth = 1.2;
      for (var x = 0.0; x < size.width; x += 9) {
        canvas.drawLine(Offset(x, y), Offset(math.min(x + 5, size.width), y), pen);
      }
    }
  }

  @override
  bool shouldRepaint(_WeekPainter old) => old.grow != grow || old.week != week || old.limit != limit || old.colour != colour;
}
