import 'package:dio/dio.dart';
import 'package:flutter_template/presentation/destinations/settings/settings_store.dart';
import 'package:flutter_template/presentation/destinations/vocab/vocab_service.dart';
import 'package:get_it/get_it.dart';
import 'package:shared_preferences/shared_preferences.dart';

class DailyQuestion {
  final String id;
  final String type;
  final String prompt;
  final List<String> options;
  final List<String> answer;
  final String explanation;

  const DailyQuestion({
    required this.id,
    required this.type,
    required this.prompt,
    required this.options,
    required this.answer,
    required this.explanation,
  });

  /// tfng có thể không kèm options.
  List<String> get choices => options.isNotEmpty || type != 'tfng'
      ? options
      : const ['TRUE', 'FALSE', 'NOT GIVEN'];

  static String _norm(String s) =>
      s.trim().replaceAll(RegExp(r'\s+'), ' ').toLowerCase();

  bool isCorrect(String input) => answer.any((a) => _norm(a) == _norm(input));

  factory DailyQuestion.fromJson(Map<String, dynamic> json) => DailyQuestion(
        id: '${json['id']}',
        type: json['type'] as String? ?? 'mcq',
        prompt: json['prompt'] as String? ?? '',
        options:
            (json['options'] as List? ?? const []).map((e) => '$e').toList(),
        answer: (json['answer'] as List? ?? const []).map((e) => '$e').toList(),
        explanation: json['explanation'] as String? ?? '',
      );
}

class DailyToday {
  final String date;
  final List<VocabCard> words;
  final List<DailyQuestion> questions;
  final bool done;
  final int streak;

  const DailyToday({
    required this.date,
    required this.words,
    required this.questions,
    required this.done,
    required this.streak,
  });

  factory DailyToday.fromJson(Map<String, dynamic> json) => DailyToday(
        date: json['date'] as String? ?? '',
        words: (json['words'] as List? ?? const [])
            .map((e) => VocabCard.fromJson(e as Map<String, dynamic>))
            .toList(),
        questions: (json['questions'] as List? ?? const [])
            .map((e) => DailyQuestion.fromJson(e as Map<String, dynamic>))
            .toList(),
        done: json['done'] as bool? ?? false,
        streak: (json['streak'] as num?)?.toInt() ?? 0,
      );
}

class DailyService {
  final Dio _dio;
  DailyService() : _dio = GetIt.I<Dio>();

  Future<DailyToday> fetchToday() => guardApi(() async {
        final settings = UserSettingsStore(GetIt.I<SharedPreferences>()).load();
        final res = await _dio.get<Object?>('daily/today', queryParameters: {
          'words': settings.dailyWords.clamp(1, 20),
          'questions': settings.dailyQuestions.clamp(1, 20),
        });
        return DailyToday.fromJson(
            unwrapData(res.data) as Map<String, dynamic>);
      }, 'Không thể tải bài học hôm nay.');

  /// Trả về streak mới.
  Future<int> complete() => guardApi(() async {
        final res = await _dio.post<Object?>('daily/today/complete');
        final map = unwrapData(res.data) as Map<String, dynamic>;
        return (map['streak'] as num?)?.toInt() ?? 0;
      }, 'Không thể lưu kết quả hôm nay.');
}
