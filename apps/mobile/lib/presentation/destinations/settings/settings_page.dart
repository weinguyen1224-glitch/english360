import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_template/navigation/base/app_router.dart';
import 'package:flutter_template/presentation/base/theme/theme_intent.dart';
import 'package:flutter_template/presentation/base/theme/theme_view_model.dart';
import 'package:flutter_template/presentation/destinations/settings/settings_service.dart';
import 'package:flutter_template/presentation/destinations/settings/settings_store.dart';
import 'package:flutter_template/repository/auth/auth_repository.dart';
import 'package:get_it/get_it.dart';
import 'package:shared_preferences/shared_preferences.dart';

@RoutePage()
class SettingsPage extends ConsumerStatefulWidget {
  const SettingsPage({super.key});

  @override
  ConsumerState<SettingsPage> createState() => _SettingsPageState();
}

class _SettingsPageState extends ConsumerState<SettingsPage> {
  late final UserSettingsStore _store =
      GetIt.I.isRegistered<UserSettingsStore>()
          ? GetIt.I<UserSettingsStore>()
          : UserSettingsStore(GetIt.I<SharedPreferences>());
  late final SettingsRemoteService _remote = SettingsRemoteService.fromGetIt();
  late final AuthRepository _auth = GetIt.I<AuthRepository>();

  late UserSettings _settings;
  bool _saving = false;
  bool _loggingOut = false;

  @override
  void initState() {
    super.initState();
    _settings = _store.load();
  }

  Future<void> _updateSettings(
    UserSettings next, {
    bool syncToServer = true,
  }) async {
    setState(() {
      _settings = next;
      _saving = true;
    });
    await _store.save(next);
    if (!syncToServer) {
      if (mounted) setState(() => _saving = false);
      return;
    }
    String? notice;
    try {
      final synced = await _remote.syncToServer(next);
      notice = synced ? 'Đã lưu và đồng bộ cài đặt.' : 'Đã lưu cài đặt trên máy.';
    } on SettingsSyncException catch (e) {
      notice = e.message;
    } catch (_) {
      notice = 'Đã lưu cài đặt trên máy.';
    }
    if (!mounted) return;
    setState(() => _saving = false);
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(notice)));
  }

  Future<void> _pickReminderTime() async {
    final picked = await showTimePicker(
      context: context,
      initialTime: _settings.reminderTime,
    );
    if (picked != null) {
      await _updateSettings(_settings.copyWith(
        reminderHour: picked.hour,
        reminderMinute: picked.minute,
      ));
    }
  }

  Future<void> _logout() async {
    setState(() => _loggingOut = true);
    try {
      await _auth.logout();
      if (!mounted) return;
      await context.router.replaceAll([const LoginRoute()]);
    } catch (_) {
      if (!mounted) return;
      setState(() => _loggingOut = false);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Đăng xuất thất bại. Vui lòng thử lại.')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final themeState = ref.watch(themeViewModelProvider);
    final themeVm = ref.read(themeViewModelProvider.notifier);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Cài đặt'),
        actions: [
          if (_saving)
            const Padding(
              padding: EdgeInsets.only(right: 16),
              child: Center(
                child: SizedBox(
                  width: 18,
                  height: 18,
                  child: CircularProgressIndicator(strokeWidth: 2),
                ),
              ),
            ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const _SectionTitle('Học tập & AI'),
          Card(
            child: Column(
              children: [
                ListTile(
                  leading: const Icon(Icons.translate_outlined),
                  title: const Text('Ngôn ngữ giải thích'),
                  subtitle: Text(_settings.explainLang == 'vi'
                      ? 'Tiếng Việt'
                      : 'English'),
                  trailing: SegmentedButton<String>(
                    segments: const [
                      ButtonSegment(value: 'vi', label: Text('Việt')),
                      ButtonSegment(value: 'en', label: Text('Anh')),
                    ],
                    selected: {_settings.explainLang},
                    onSelectionChanged: (values) => _updateSettings(
                      _settings.copyWith(explainLang: values.first),
                    ),
                  ),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.flag_outlined),
                  title: const Text('Mục tiêu band IELTS'),
                  subtitle: Text(
                      'Band ${_settings.targetBand.toStringAsFixed(1)}'),
                  trailing: SizedBox(
                    width: 160,
                    child: Slider(
                      value: _settings.targetBand,
                      min: 5.0,
                      max: 9.0,
                      divisions: 8,
                      label: _settings.targetBand.toStringAsFixed(1),
                      onChanged: (v) => setState(() {
                        _settings = _settings.copyWith(targetBand: v);
                      }),
                      onChangeEnd: (v) => _updateSettings(
                        _settings.copyWith(targetBand: v),
                      ),
                    ),
                  ),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.style_outlined),
                  title: const Text('Số từ mới mỗi ngày (x)'),
                  subtitle: Text('${_settings.dailyWords} từ / ngày'),
                  trailing: _StepperRow(
                    value: _settings.dailyWords,
                    min: 5,
                    max: 50,
                    step: 5,
                    onChanged: (v) => _updateSettings(
                      _settings.copyWith(dailyWords: v),
                    ),
                  ),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.quiz_outlined),
                  title: const Text('Số câu luyện mỗi ngày (y)'),
                  subtitle: Text('${_settings.dailyQuestions} câu / ngày'),
                  trailing: _StepperRow(
                    value: _settings.dailyQuestions,
                    min: 3,
                    max: 30,
                    step: 1,
                    onChanged: (v) => _updateSettings(
                      _settings.copyWith(dailyQuestions: v),
                    ),
                  ),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.notifications_active_outlined),
                  title: const Text('Giờ nhắc học hằng ngày'),
                  subtitle: Text(
                    '${_settings.reminderHour.toString().padLeft(2, '0')}:${_settings.reminderMinute.toString().padLeft(2, '0')}',
                  ),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: _pickReminderTime,
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          const _SectionTitle('Giao diện'),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('Chế độ hiển thị (Sáng / Tối)'),
                  const SizedBox(height: 10),
                  SizedBox(
                    width: double.infinity,
                    child: SegmentedButton<ThemeMode>(
                      segments: const [
                        ButtonSegment(
                          value: ThemeMode.system,
                          icon: Icon(Icons.brightness_auto_outlined),
                          label: Text('Hệ thống'),
                        ),
                        ButtonSegment(
                          value: ThemeMode.light,
                          icon: Icon(Icons.light_mode_outlined),
                          label: Text('Sáng'),
                        ),
                        ButtonSegment(
                          value: ThemeMode.dark,
                          icon: Icon(Icons.dark_mode_outlined),
                          label: Text('Tối'),
                        ),
                      ],
                      selected: {themeState.themeMode},
                      onSelectionChanged: (modes) {
                        themeVm.onIntent(
                          SetThemeModeThemeIntent(mode: modes.first),
                        );
                      },
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 8),
          Card(
            child: SwitchListTile(
              secondary: const Icon(Icons.animation_outlined),
              title: const Text('Hiệu ứng chuyển động'),
              subtitle: const Text('Bật hiệu ứng khi mở danh sách'),
              value: _settings.animationsEnabled,
              onChanged: (enabled) => _updateSettings(
                _settings.copyWith(animationsEnabled: enabled),
                syncToServer: false,
              ),
            ),
          ),
          const SizedBox(height: 24),
          FilledButton.tonalIcon(
            onPressed: _loggingOut ? null : _logout,
            style: FilledButton.styleFrom(
              foregroundColor: Theme.of(context).colorScheme.error,
            ),
            icon: _loggingOut
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Icon(Icons.logout),
            label: Text(_loggingOut ? 'Đang đăng xuất...' : 'Đăng xuất'),
          ),
        ],
      ),
    );
  }
}

class _SectionTitle extends StatelessWidget {
  final String text;
  const _SectionTitle(this.text);

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(left: 4, bottom: 8),
      child: Text(
        text,
        style: Theme.of(context)
            .textTheme
            .titleSmall
            ?.copyWith(color: Theme.of(context).colorScheme.primary),
      ),
    );
  }
}

class _StepperRow extends StatelessWidget {
  final int value;
  final int min;
  final int max;
  final int step;
  final ValueChanged<int> onChanged;

  const _StepperRow({
    required this.value,
    required this.min,
    required this.max,
    required this.step,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        IconButton(
          icon: const Icon(Icons.remove_circle_outline),
          onPressed: value - step >= min ? () => onChanged(value - step) : null,
        ),
        Text('$value', style: Theme.of(context).textTheme.titleMedium),
        IconButton(
          icon: const Icon(Icons.add_circle_outline),
          onPressed: value + step <= max ? () => onChanged(value + step) : null,
        ),
      ],
    );
  }
}
