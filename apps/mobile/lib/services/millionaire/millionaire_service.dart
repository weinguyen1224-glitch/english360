import 'package:dio/dio.dart';
import 'package:flutter_template/services/grading/grading_remote_service.dart';
import 'package:get_it/get_it.dart';

class MillionaireFailure implements Exception {
  final String message;
  const MillionaireFailure(this.message);

  @override
  String toString() => message;
}

class MillionaireQuestion {
  final String id;
  final String prompt;
  final List<String> options;

  const MillionaireQuestion(
      {required this.id, required this.prompt, required this.options});

  factory MillionaireQuestion.fromJson(Map<String, dynamic> j) =>
      MillionaireQuestion(
        id: j['id'].toString(),
        prompt: j['prompt'] as String? ?? '',
        options: [for (final o in j['options'] as List? ?? const []) '$o'],
      );
}

class MillionaireGame {
  final String id;

  /// playing | won | lost | walked
  final String status;
  final int index;
  final MillionaireQuestion? question;
  final int prize;
  final List<int> ladder;
  final List<int> safeIndexes;
  final Map<String, bool> lifelines;

  const MillionaireGame({
    required this.id,
    required this.status,
    required this.index,
    required this.question,
    required this.prize,
    required this.ladder,
    required this.safeIndexes,
    required this.lifelines,
  });

  bool get playing => status == 'playing';

  factory MillionaireGame.fromJson(Map<String, dynamic> j) {
    final q = j['question'];
    return MillionaireGame(
      id: j['id'].toString(),
      status: j['status'] as String? ?? 'playing',
      index: (j['index'] as num?)?.toInt() ?? 0,
      question:
          q is Map<String, dynamic> ? MillionaireQuestion.fromJson(q) : null,
      prize: (j['prize'] as num?)?.toInt() ?? 0,
      ladder: [
        for (final p in j['ladder'] as List? ?? const []) (p as num).toInt()
      ],
      safeIndexes: [
        for (final s in j['safeIndexes'] as List? ?? const [4, 9])
          (s as num).toInt()
      ],
      lifelines: {
        for (final e in (j['lifelines'] as Map? ?? const {}).entries)
          '${e.key}': e.value == true,
      },
    );
  }
}

class AnswerResult {
  final bool correct;

  /// Correct option text.
  final String answer;
  final MillionaireGame game;

  const AnswerResult(
      {required this.correct, required this.answer, required this.game});

  factory AnswerResult.fromJson(Map<String, dynamic> j) => AnswerResult(
        correct: j['correct'] == true,
        answer: '${j['answer'] ?? ''}',
        game: MillionaireGame.fromJson(j['game'] as Map<String, dynamic>),
      );
}

class LifelineResult {
  /// Option texts removed by 50:50.
  final List<String> remove;

  /// Option text => percent.
  final Map<String, int> percents;
  final String? hint;

  const LifelineResult(
      {this.remove = const [], this.percents = const {}, this.hint});

  factory LifelineResult.fromJson(Map<String, dynamic> j) => LifelineResult(
        remove: [for (final o in j['remove'] as List? ?? const []) '$o'],
        percents: {
          for (final e in (j['percents'] as Map? ?? const {}).entries)
            '${e.key}': (e.value as num).toInt(),
        },
        hint: j['hint'] as String?,
      );
}

class MillionaireService {
  final Dio _dio;

  MillionaireService({Dio? dio}) : _dio = dio ?? GetIt.I<Dio>();

  Future<MillionaireGame> start() => _post(
      'millionaire/games', const <String, dynamic>{}, MillionaireGame.fromJson);

  Future<AnswerResult> answer(String id, String questionId, String value) =>
      _post('millionaire/games/$id/answer',
          {'questionId': questionId, 'value': value}, AnswerResult.fromJson);

  /// `type`: fifty | audience | ai
  Future<LifelineResult> lifeline(String id, String type) => _post(
      'millionaire/games/$id/lifeline',
      {'type': type},
      LifelineResult.fromJson);

  Future<MillionaireGame> walkAway(String id) =>
      _post('millionaire/games/$id/walk-away', null, MillionaireGame.fromJson);

  Future<T> _post<T>(
      String path, Object? body, T Function(Map<String, dynamic>) parse) async {
    const invalid = MillionaireFailure('Phản hồi từ máy chủ không hợp lệ.');
    try {
      final raw = (await _dio.post<Object?>(path, data: body)).data;
      final inner = raw is Map<String, dynamic> ? raw['data'] : null;
      if (inner is! Map<String, dynamic>) throw invalid;
      return parse(inner);
    } on DioException catch (e) {
      if (e.response?.statusCode == 429) {
        throw const MillionaireFailure(
            'Bạn thao tác quá nhanh, đợi một chút rồi thử lại.');
      }
      throw MillionaireFailure(GradingRemoteService.errorMessage(e));
    } on TypeError {
      throw invalid;
    }
  }
}

/// 1000000 => "1.000.000 ₫"
String formatVnd(int v) {
  final s = v.abs().toString();
  final out = StringBuffer(v < 0 ? '-' : '');
  for (var i = 0; i < s.length; i++) {
    if (i > 0 && (s.length - i) % 3 == 0) out.write('.');
    out.write(s[i]);
  }
  return '$out ₫';
}
