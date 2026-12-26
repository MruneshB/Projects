import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models.dart';
import '../state.dart';
import '../widgets/charts.dart';
import '../widgets/limit_editor.dart';
import 'app_detail.dart';

class TodayScreen extends ConsumerWidget {
  const TodayScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(appProvider);
    final controller = ref.read(appProvider.notifier);
    final theme = Theme.of(context);
    final totalLimit = state.limitFor(totalId);
    final used = state.apps.where((app) => app.minutes > 0).toList();

    return RefreshIndicator(
      onRefresh: controller.refresh,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
        children: [
          Text('Today', style: theme.textTheme.headlineMedium?.copyWith(fontWeight: FontWeight.w700)),
          Text('Your screen time so far', style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant)),
          if (state.demo) const _DemoBanner(),
          const SizedBox(height: 20),
          Center(
            child: UsageRing(
              minutes: state.totalMinutes,
              limit: totalLimit,
              colour: usageColour(context, state.totalMinutes, totalLimit, state.settings.threshold),
            ),
          ),
          const SizedBox(height: 24),
          Text('Apps', style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
          const SizedBox(height: 4),
          if (used.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 32),
              child: Text('No app use recorded yet today.', textAlign: TextAlign.center, style: theme.textTheme.bodyLarge),
            ),
          for (final app in used) _AppTile(app: app, limit: state.limitFor(app.id), threshold: state.settings.threshold),
        ],
      ),
    );
  }
}

class _DemoBanner extends ConsumerWidget {
  const _DemoBanner();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final controller = ref.read(appProvider.notifier);
    final scheme = Theme.of(context).colorScheme;
    return Card(
      margin: const EdgeInsets.only(top: 14),
      color: scheme.secondaryContainer,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Sample data', style: TextStyle(fontWeight: FontWeight.w700, color: scheme.onSecondaryContainer)),
            Text('These apps and times are made up. Add an hour of use to see the warnings.', style: TextStyle(color: scheme.onSecondaryContainer)),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              children: [
                FilledButton.icon(onPressed: controller.simulateHour, icon: const Icon(Icons.fast_forward_rounded), label: const Text('Simulate an hour')),
                TextButton(onPressed: controller.resetDemo, child: const Text('Reset')),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _AppTile extends StatelessWidget {
  const _AppTile({required this.app, required this.limit, required this.threshold});

  final AppUsage app;
  final int? limit;
  final double threshold;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colour = usageColour(context, app.minutes, limit, threshold);
    return Card(
      margin: const EdgeInsets.only(top: 8),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => AppDetailScreen(appId: app.id))),
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            children: [
              AppBadge(app: app),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(child: Text(app.name, style: theme.textTheme.titleMedium, overflow: TextOverflow.ellipsis)),
                        Text(formatMinutes(app.minutes), style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
                      ],
                    ),
                    const SizedBox(height: 8),
                    ClipRRect(
                      borderRadius: BorderRadius.circular(4),
                      child: LinearProgressIndicator(
                        value: limit == null ? 0 : (app.minutes / limit!).clamp(0.0, 1.0),
                        minHeight: 6,
                        color: colour,
                        backgroundColor: theme.colorScheme.surfaceContainerHighest,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      limit == null
                          ? 'No limit set'
                          : app.minutes >= limit!
                              ? 'Over your ${formatMinutes(limit!)} limit'
                              : '${formatMinutes(limit! - app.minutes)} left of ${formatMinutes(limit!)}',
                      style: theme.textTheme.bodySmall?.copyWith(color: limit != null && app.minutes >= limit! ? theme.colorScheme.error : theme.colorScheme.onSurfaceVariant),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 4),
              Icon(Icons.chevron_right_rounded, color: theme.colorScheme.onSurfaceVariant),
            ],
          ),
        ),
      ),
    );
  }
}
