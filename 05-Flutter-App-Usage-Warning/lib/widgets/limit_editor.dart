import 'package:flutter/material.dart';

import '../models.dart';

/// A switch and a slider for one daily limit. Reports null when the limit is switched off.
class LimitEditor extends StatelessWidget {
  const LimitEditor({super.key, required this.title, required this.minutes, required this.onChanged, this.max = 240});

  final String title;
  final int? minutes;
  final ValueChanged<int?> onChanged;
  final int max;

  @override
  Widget build(BuildContext context) {
    final on = minutes != null;
    final theme = Theme.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: Text(title),
          subtitle: Text(on ? '${formatMinutes(minutes!)} a day' : 'No limit'),
          value: on,
          onChanged: (value) => onChanged(value ? 60 : null),
        ),
        if (on)
          Slider(
            value: minutes!.clamp(15, max).toDouble(),
            min: 15,
            max: max.toDouble(),
            divisions: (max - 15) ~/ 15,
            label: formatMinutes(minutes!),
            semanticFormatterCallback: (value) => formatMinutes(value.round()),
            onChanged: (value) => onChanged(value.round()),
          ),
        if (on)
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text('15m', style: theme.textTheme.bodySmall),
              Text(formatMinutes(max), style: theme.textTheme.bodySmall),
            ],
          ),
      ],
    );
  }
}

/// The coloured circle with an app's first letter.
class AppBadge extends StatelessWidget {
  const AppBadge({super.key, required this.app, this.size = 44});

  final AppUsage app;
  final double size;

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
        child: Container(
          width: size,
          height: size,
          alignment: Alignment.center,
          decoration: BoxDecoration(color: app.colour, borderRadius: BorderRadius.circular(size * 0.3)),
          child: Text(app.name.characters.first.toUpperCase(), style: TextStyle(color: Colors.white, fontSize: size * 0.45, fontWeight: FontWeight.w700)),
        ),
      );
}
