import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'models.dart';
import 'screens/limits.dart';
import 'screens/settings.dart';
import 'screens/today.dart';
import 'screens/warnings.dart';
import 'state.dart';

void main() => runApp(const ProviderScope(child: PauseApp()));

class PauseApp extends ConsumerWidget {
  const PauseApp({super.key});

  static const _seed = Color(0xFF5B5BD6);

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final mode = ref.watch(appProvider.select((state) => state.settings.theme));
    ThemeData theme(Brightness brightness) => ThemeData(
          colorScheme: ColorScheme.fromSeed(seedColor: _seed, brightness: brightness),
          cardTheme: const CardThemeData(elevation: 0, margin: EdgeInsets.zero),
        );
    return MaterialApp(
      title: 'Pause',
      debugShowCheckedModeBanner: false,
      theme: theme(Brightness.light).copyWith(cardTheme: CardThemeData(elevation: 0, margin: EdgeInsets.zero, color: ColorScheme.fromSeed(seedColor: _seed).surfaceContainerLow)),
      darkTheme: theme(Brightness.dark),
      themeMode: mode,
      home: const Home(),
    );
  }
}

class Home extends ConsumerStatefulWidget {
  const Home({super.key});

  @override
  ConsumerState<Home> createState() => _HomeState();
}

class _HomeState extends ConsumerState<Home> with WidgetsBindingObserver {
  int _tab = 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  /// Coming back to the app (for example from the phone's settings) re-reads the figures.
  @override
  void didChangeAppLifecycleState(AppLifecycleState lifecycle) {
    if (lifecycle == AppLifecycleState.resumed) ref.read(appProvider.notifier).refresh();
  }

  void _showTimeUp(WarningEntry entry) {
    final controller = ref.read(appProvider.notifier);
    showModalBottomSheet<void>(
      context: context,
      isDismissible: false,
      enableDrag: false,
      builder: (sheet) {
        final theme = Theme.of(sheet);
        return SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(24, 28, 24, 20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(Icons.timer_off_rounded, size: 56, color: theme.colorScheme.error),
                const SizedBox(height: 12),
                Text(warningTitle(entry), textAlign: TextAlign.center, style: theme.textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w700)),
                const SizedBox(height: 6),
                Text(warningBody(entry), textAlign: TextAlign.center, style: theme.textTheme.bodyLarge),
                const SizedBox(height: 22),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton(
                    onPressed: () {
                      controller.dismissTimeUp();
                      Navigator.of(sheet).pop();
                    },
                    child: const Text('I’m done'),
                  ),
                ),
                const SizedBox(height: 8),
                SizedBox(
                  width: double.infinity,
                  child: OutlinedButton(
                    onPressed: () {
                      controller.snooze(entry);
                      Navigator.of(sheet).pop();
                    },
                    child: const Text('5 more minutes'),
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(appProvider);
    ref.listen(appProvider.select((state) => state.timeUp), (previous, next) {
      if (next != null && previous == null) _showTimeUp(next);
    });

    if (state.loading) return const Scaffold(body: Center(child: CircularProgressIndicator()));
    if (!state.hasAccess) return const _AccessScreen();

    final unseen = state.history.where((entry) => dateKey(entry.time) == dateKey(DateTime.now())).length;
    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: IndexedStack(index: _tab, children: const [TodayScreen(), LimitsScreen(), WarningsScreen(), SettingsScreen()]),
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tab,
        onDestinationSelected: (index) => setState(() => _tab = index),
        destinations: [
          const NavigationDestination(icon: Icon(Icons.donut_large_outlined), selectedIcon: Icon(Icons.donut_large_rounded), label: 'Today'),
          const NavigationDestination(icon: Icon(Icons.tune_outlined), selectedIcon: Icon(Icons.tune_rounded), label: 'Limits'),
          NavigationDestination(
            icon: Badge(isLabelVisible: unseen > 0, label: Text('$unseen'), child: const Icon(Icons.notifications_none_rounded)),
            selectedIcon: const Icon(Icons.notifications_rounded),
            label: 'Warnings',
          ),
          const NavigationDestination(icon: Icon(Icons.settings_outlined), selectedIcon: Icon(Icons.settings_rounded), label: 'Settings'),
        ],
      ),
    );
  }
}

/// Shown on Android until the person lets Pause read app usage.
class _AccessScreen extends ConsumerWidget {
  const _AccessScreen();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final controller = ref.read(appProvider.notifier);
    final theme = Theme.of(context);
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(28),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(Icons.hourglass_top_rounded, size: 72, color: theme.colorScheme.primary),
              const SizedBox(height: 18),
              Text('Welcome to Pause', style: theme.textTheme.headlineMedium?.copyWith(fontWeight: FontWeight.w700)),
              const SizedBox(height: 10),
              Text(
                'To show your screen time, Pause needs permission to read how long each app is used. The figures stay on this phone.',
                textAlign: TextAlign.center,
                style: theme.textTheme.bodyLarge,
              ),
              const SizedBox(height: 26),
              SizedBox(width: double.infinity, child: FilledButton(onPressed: controller.openAccessSettings, child: const Text('Allow usage access'))),
              const SizedBox(height: 8),
              SizedBox(width: double.infinity, child: OutlinedButton(onPressed: () => controller.useDemo(true), child: const Text('Try with sample data'))),
            ],
          ),
        ),
      ),
    );
  }
}
