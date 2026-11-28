import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

final animationsEnabledNotifier = ValueNotifier<bool>(true);

class UserSettings {
  final String explainLang;
  final double targetBand;
  final int dailyWords;
  final int dailyQuestions;
  final int reminderHour;
  final int reminderMinute;
  final bool animationsEnabled;

  const UserSettings({
    this.explainLang = 'vi',
    this.targetBand = 6.5,
    this.dailyWords = 10,
    this.dailyQuestions = 5,
    this.reminderHour = 20,
    this.reminderMinute = 0,
    this.animationsEnabled = true,
  });

  TimeOfDay get reminderTime =>
      TimeOfDay(hour: reminderHour, minute: reminderMinute);

  UserSettings copyWith({
    String? explainLang,
    double? targetBand,
    int? dailyWords,
    int? dailyQuestions,
    int? reminderHour,
    int? reminderMinute,
    bool? animationsEnabled,
  }) {
    return UserSettings(
      explainLang: explainLang ?? this.explainLang,
      targetBand: targetBand ?? this.targetBand,
      dailyWords: dailyWords ?? this.dailyWords,
      dailyQuestions: dailyQuestions ?? this.dailyQuestions,
      reminderHour: reminderHour ?? this.reminderHour,
      reminderMinute: reminderMinute ?? this.reminderMinute,
      animationsEnabled: animationsEnabled ?? this.animationsEnabled,
    );
  }

  Map<String, dynamic> toPatchPayload() => {
        'explainLang': explainLang,
        'targetBand': targetBand,
        'dailyWords': dailyWords,
        'dailyQuestions': dailyQuestions,
        'reminderTime':
            '${reminderHour.toString().padLeft(2, '0')}:${reminderMinute.toString().padLeft(2, '0')}',
      };
}

class UserSettingsStore {
  static const keyExplainLang = 'settings:explain_lang';
  static const keyTargetBand = 'settings:target_band';
  static const keyDailyWords = 'settings:daily_words';
  static const keyDailyQuestions = 'settings:daily_questions';
  static const keyReminderHour = 'settings:reminder_hour';
  static const keyReminderMinute = 'settings:reminder_minute';
  static const keyAnimationsEnabled = 'settings:animations_enabled';

  final SharedPreferences _prefs;

  const UserSettingsStore(this._prefs);

  UserSettings load() {
    final settings = UserSettings(
      explainLang: _prefs.getString(keyExplainLang) ?? 'vi',
      targetBand: _prefs.getDouble(keyTargetBand) ?? 6.5,
      dailyWords: _prefs.getInt(keyDailyWords) ?? 10,
      dailyQuestions: _prefs.getInt(keyDailyQuestions) ?? 5,
      reminderHour: _prefs.getInt(keyReminderHour) ?? 20,
      reminderMinute: _prefs.getInt(keyReminderMinute) ?? 0,
      animationsEnabled: _prefs.getBool(keyAnimationsEnabled) ?? true,
    );
    animationsEnabledNotifier.value = settings.animationsEnabled;
    return settings;
  }

  Future<void> save(UserSettings settings) async {
    await Future.wait([
      _prefs.setString(keyExplainLang, settings.explainLang),
      _prefs.setDouble(keyTargetBand, settings.targetBand),
      _prefs.setInt(keyDailyWords, settings.dailyWords),
      _prefs.setInt(keyDailyQuestions, settings.dailyQuestions),
      _prefs.setInt(keyReminderHour, settings.reminderHour),
      _prefs.setInt(keyReminderMinute, settings.reminderMinute),
      _prefs.setBool(keyAnimationsEnabled, settings.animationsEnabled),
    ]);
    animationsEnabledNotifier.value = settings.animationsEnabled;
  }
}
