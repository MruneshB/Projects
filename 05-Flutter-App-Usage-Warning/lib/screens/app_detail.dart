import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models.dart';
import '../state.dart';
import '../widgets/charts.dart';
import '../widgets/limit_editor.dart';

class AppDetailScreen extends ConsumerWidget {
  const AppDetailScreen({super.key, required this.appId});

  final String appId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(appProvider);
    final controller = ref.read(appProvider.notifier);
    final theme = Theme.of(context);
    final matches = state.apps.where((app) => app.id == appId);
    if (matches.isEmpty) return Scaffold(appBar: AppBar(), body: const Center(child: Text('No data for this app.')));
    final app = matches.first;
    final limit = state.limitFor(app.id);

    Widget figure(String label, String value) => Expanded(
          child: Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(label, style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant)),
                  Text(value, style: theme.textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w700)),
                ],
              ),
            ),
          ),
        );

    return Scaffold(
      appBar: AppBar(title: Text(app.name)),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
        children: [
          Row(
            children: [
              AppBadge(app: app, size: 56),
              const SizedBox(width: 14),
              Expanded(
                child: Text(
                  limit == null
                      ? 'No daily limit yet'
                      : app.minutes >= limit
                          ? 'Over today’s limit'
                          : '${formatMinutes(limit - app.minutes)} left today',
                  style: theme.textTheme.titleMedium,
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Row(children: [figure('Today', formatMinutes(app.minutes)), const SizedBox(width: 8), figure('Daily average', formatMinutes(app.dailyAverage))]),
          const SizedBox(height: 16),
          Text('Last 7 days', style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
          const SizedBox(height: 8),
          Card(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(8, 14, 8, 10),
              child: WeekChart(week: app.week, limit: state.limits[app.id], colour: app.colour),
            ),
          ),
          const SizedBox(height: 16),
          Card(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 14),
              child: LimitEditor(title: 'Daily limit', minutes: state.limits[app.id], onChanged: (minutes) => controller.setLimit(app.id, minutes)),
            ),
          ),
        ],
      ),
    );
  }
}
