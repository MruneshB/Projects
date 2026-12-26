import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models.dart';
import '../state.dart';

class WarningsScreen extends ConsumerWidget {
  const WarningsScreen({super.key});

  static String _when(DateTime time) {
    final now = DateTime.now();
    final clock = '${time.hour.toString().padLeft(2, '0')}:${time.minute.toString().padLeft(2, '0')}';
    return dateKey(time) == dateKey(now) ? 'Today, $clock' : '${time.day}/${time.month}, $clock';
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final history = ref.watch(appProvider.select((state) => state.history));
    final theme = Theme.of(context);

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
      children: [
        Row(
          children: [
            Expanded(child: Text('Warnings', style: theme.textTheme.headlineMedium?.copyWith(fontWeight: FontWeight.w700))),
            if (history.isNotEmpty) TextButton(onPressed: ref.read(appProvider.notifier).clearHistory, child: const Text('Clear')),
          ],
        ),
        if (history.isEmpty)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 72),
            child: Column(
              children: [
                Icon(Icons.notifications_none_rounded, size: 56, color: theme.colorScheme.onSurfaceVariant),
                const SizedBox(height: 12),
                Text('No warnings yet', style: theme.textTheme.titleMedium),
                Text('They appear here when you get close to a limit.', textAlign: TextAlign.center, style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant)),
              ],
            ),
          ),
        for (final entry in history)
          Card(
            margin: const EdgeInsets.only(top: 8),
            child: ListTile(
              leading: Icon(
                entry.kind == WarningKind.over ? Icons.timer_off_rounded : Icons.hourglass_bottom_rounded,
                color: entry.kind == WarningKind.over ? theme.colorScheme.error : const Color(0xFFE0922F),
              ),
              title: Text(warningTitle(entry)),
              subtitle: Text('${warningBody(entry)}\n${_when(entry.time)}'),
              isThreeLine: true,
            ),
          ),
      ],
    );
  }
}
