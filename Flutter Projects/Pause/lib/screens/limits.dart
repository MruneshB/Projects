import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models.dart';
import '../state.dart';
import '../widgets/limit_editor.dart';

class LimitsScreen extends ConsumerWidget {
  const LimitsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(appProvider);
    final controller = ref.read(appProvider.notifier);
    final theme = Theme.of(context);
    final total = state.settings.totalLimit;

    void edit(AppUsage app) => showModalBottomSheet<void>(
          context: context,
          showDragHandle: true,
          builder: (_) => Consumer(
            builder: (context, ref, _) => Padding(
              padding: const EdgeInsets.fromLTRB(24, 0, 24, 28),
              child: LimitEditor(
                title: 'Daily limit for ${app.name}',
                minutes: ref.watch(appProvider).limits[app.id],
                onChanged: (minutes) => controller.setLimit(app.id, minutes),
              ),
            ),
          ),
        );

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
      children: [
        Text('Limits', style: theme.textTheme.headlineMedium?.copyWith(fontWeight: FontWeight.w700)),
        Text('Pause warns you as you get close, and again when time is up.', style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant)),
        const SizedBox(height: 14),
        Card(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 14),
            child: LimitEditor(
              title: 'All apps together',
              minutes: total > 0 ? total : null,
              max: 480,
              onChanged: (minutes) => controller.updateSettings(state.settings.copyWith(totalLimit: minutes ?? 0)),
            ),
          ),
        ),
        const SizedBox(height: 16),
        Text('Per app', style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
        const SizedBox(height: 4),
        Card(
          clipBehavior: Clip.antiAlias,
          child: Column(
            children: [
              for (final app in state.apps)
                ListTile(
                  leading: AppBadge(app: app, size: 38),
                  title: Text(app.name),
                  subtitle: Text(state.limits[app.id] == null ? 'No limit' : '${formatMinutes(state.limits[app.id]!)} a day'),
                  trailing: const Icon(Icons.tune_rounded),
                  onTap: () => edit(app),
                ),
              if (state.apps.isEmpty) const ListTile(title: Text('No apps to show yet.')),
            ],
          ),
        ),
      ],
    );
  }
}
