import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../state.dart';

class SettingsScreen extends ConsumerWidget {
  const SettingsScreen({super.key});

  static String _hour(int hour) => '${hour.toString().padLeft(2, '0')}:00';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(appProvider);
    final controller = ref.read(appProvider.notifier);
    final settings = state.settings;
    final theme = Theme.of(context);

    Widget heading(String text) => Padding(
          padding: const EdgeInsets.fromLTRB(4, 18, 4, 6),
          child: Text(text, style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
        );

    Widget hourPicker(String label, int value, ValueChanged<int> onChanged) => Expanded(
          child: DropdownButtonFormField<int>(
            initialValue: value,
            decoration: InputDecoration(labelText: label, border: const OutlineInputBorder()),
            items: [for (var hour = 0; hour < 24; hour++) DropdownMenuItem(value: hour, child: Text(_hour(hour)))],
            onChanged: settings.quietOn ? (hour) => onChanged(hour!) : null,
          ),
        );

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
      children: [
        Text('Settings', style: theme.textTheme.headlineMedium?.copyWith(fontWeight: FontWeight.w700)),
        heading('Appearance'),
        SegmentedButton<ThemeMode>(
          segments: const [
            ButtonSegment(value: ThemeMode.system, label: Text('System')),
            ButtonSegment(value: ThemeMode.light, label: Text('Light')),
            ButtonSegment(value: ThemeMode.dark, label: Text('Dark')),
          ],
          selected: {settings.theme},
          onSelectionChanged: (choice) => controller.updateSettings(settings.copyWith(theme: choice.first)),
        ),
        heading('Early warning'),
        Card(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 8),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Warn me at ${(settings.threshold * 100).round()}% of a limit'),
                Slider(
                  value: settings.threshold,
                  min: 0.5,
                  max: 0.95,
                  divisions: 9,
                  label: '${(settings.threshold * 100).round()}%',
                  semanticFormatterCallback: (value) => '${(value * 100).round()} percent',
                  onChanged: (value) => controller.updateSettings(settings.copyWith(threshold: value)),
                ),
              ],
            ),
          ),
        ),
        heading('Quiet hours'),
        Card(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
            child: Column(
              children: [
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const Text('No notifications at night'),
                  subtitle: const Text('Warnings are still listed in the app.'),
                  value: settings.quietOn,
                  onChanged: (value) => controller.updateSettings(settings.copyWith(quietOn: value)),
                ),
                Row(
                  children: [
                    hourPicker('From', settings.quietStart, (hour) => controller.updateSettings(settings.copyWith(quietStart: hour))),
                    const SizedBox(width: 12),
                    hourPicker('Until', settings.quietEnd, (hour) => controller.updateSettings(settings.copyWith(quietEnd: hour))),
                  ],
                ),
              ],
            ),
          ),
        ),
        heading('Data'),
        Card(
          clipBehavior: Clip.antiAlias,
          child: Column(
            children: [
              if (controller.canUseRealData)
                SwitchListTile(
                  title: const Text('Use sample data'),
                  subtitle: const Text('Switching clears your limits and warnings.'),
                  value: state.demo,
                  onChanged: controller.useDemo,
                )
              else
                const ListTile(
                  leading: Icon(Icons.info_outline_rounded),
                  title: Text('This is the web demo'),
                  subtitle: Text('A browser cannot read app usage, so the figures are made up. The Android app reads real usage.'),
                ),
              if (controller.canUseRealData && !state.demo)
                ListTile(
                  leading: const Icon(Icons.notifications_active_outlined),
                  title: const Text('Allow notifications'),
                  onTap: controller.askToNotify,
                ),
            ],
          ),
        ),
        const SizedBox(height: 18),
        Text('Pause · a Flutter demo by Mrunesh Babar', textAlign: TextAlign.center, style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant)),
      ],
    );
  }
}
