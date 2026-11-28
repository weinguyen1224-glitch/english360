import 'package:dio/dio.dart';
import 'package:flutter_template/services/grading/grading_remote_service.dart';
import 'package:get_it/get_it.dart';

/// Câu hỏi trong `GET tests/:id` (PublicQuestionDto). Không có đáp án.
class ExamQuestion {
  final String id;
  final String type;
  final String prompt;
  final String? taskType;
  final int? part;
  final int? prepSec;
  final int? speakSec;

  const ExamQuestion({
    required this.id,
    required this.type,
    required this.prompt,
    this.taskType,
    this.part,
    this.prepSec,
    this.speakSec,
  });

  factory ExamQuestion.fromJson(Map<String, dynamic> j) => ExamQuestion(
        id: j['id'] as String,
        type: j['type'] as String? ?? '',
        prompt: j['prompt'] as String? ?? '',
        taskType: j['taskType'] as String?,
        part: (j['part'] as num?)?.toInt(),
        prepSec: (j['prepSec'] as num?)?.toInt(),
        speakSec: (j['speakSec'] as num?)?.toInt(),
      );
}

/// `GET tests/:id`, câu hỏi đã trải phẳng theo thứ tự section.
class ExamTest {
  final String id;
  final String title;
  final int durationMin;
  final List<ExamQuestion> questions;

  const ExamTest({
    required this.id,
    required this.title,
    required this.durationMin,
    required this.questions,
  });

  factory ExamTest.fromJson(Map<String, dynamic> j) => ExamTest(
        id: j['id'] as String,
        title: j['title'] as String? ?? '',
        durationMin: (j['durationMin'] as num?)?.toInt() ?? 0,
        questions: [
          for (final s in (j['sections'] as List? ?? const []))
            for (final q in ((s as Map)['questions'] as List? ?? const []))
              ExamQuestion.fromJson(q as Map<String, dynamic>),
        ],
      );
}

class AttemptItem {
  final String questionId;
  final String? value;
  final Map<String, dynamic>? grading;

  const AttemptItem(
      {required this.questionId, required this.value, required this.grading});

  /// `grading` là `{ error }` khi AI chấm lỗi.
  String? get gradingError => grading?['error'] as String?;
  bool get graded => grading != null && grading!['overall'] is num;

  factory AttemptItem.fromJson(Map<String, dynamic> j) => AttemptItem(
        questionId: j['questionId'] as String,
        value: j['value'] as String?,
        grading: j['grading'] as Map<String, dynamic>?,
      );
}

/// `AttemptDto` (apps/backend/src/modules/assessment/dto/attempt.dto.ts).
class Attempt {
  final String id;
  final String testId;
  final String title;
  final String status;
  final DateTime? deadlineAt;
  final double? band;
  final String? cefr;
  final List<AttemptItem> items;

  const Attempt({
    required this.id,
    required this.testId,
    required this.title,
    required this.status,
    required this.deadlineAt,
    required this.band,
    required this.cefr,
    required this.items,
  });

  factory Attempt.fromJson(Map<String, dynamic> j) => Attempt(
        id: j['id'] as String,
        testId: j['testId'] as String,
        title: j['title'] as String? ?? '',
        status: j['status'] as String? ?? '',
        deadlineAt: DateTime.tryParse(j['deadlineAt'] as String? ?? ''),
        band: (j['band'] as num?)?.toDouble(),
        cefr: j['cefr'] as String?,
        items: [
          for (final i in (j['items'] as List? ?? const []))
            AttemptItem.fromJson(i as Map<String, dynamic>),
        ],
      );
}

/// Làm bài Writing/Speaking theo đề thật qua `attempts` để Lịch sử/Thống kê ghi band.
class ExamAttemptService {
  final Dio _dio;

  ExamAttemptService({Dio? dio}) : _dio = dio ?? GetIt.I<Dio>();

  Future<ExamTest> fetchTest(String id) async =>
      ExamTest.fromJson(await _call(() => _dio.get<Object?>('tests/$id')));

  /// Trả bài đang làm dở còn hạn nếu có, không thì tạo mới.
  Future<Attempt> start(String testId) async => Attempt.fromJson(await _call(
      () => _dio.post<Object?>('attempts', data: {'testId': testId})));

  Future<Attempt> fetch(String attemptId) async => Attempt.fromJson(
      await _call(() => _dio.get<Object?>('attempts/$attemptId')));

  Future<void> saveAnswer(
      String attemptId, String questionId, String value) async {
    await _call(() => _dio.put<Object?>('attempts/$attemptId/answers',
        data: {'questionId': questionId, 'value': value}));
  }

  /// Chấm ngay câu speaking; trả `SpeakingGradeResponse` dạng map.
  Future<Map<String, dynamic>> uploadSpeaking({
    required String attemptId,
    required String questionId,
    required String wavPath,
    required String mode,
    required String explainLang,
  }) async {
    final form = FormData.fromMap({
      'file': await MultipartFile.fromFile(wavPath,
          filename: 'answer.wav', contentType: DioMediaType('audio', 'wav')),
      'mode': mode,
      'explainLang': explainLang,
    });
    return _call(() => _dio.post<Object?>(
        'attempts/$attemptId/answers/$questionId/audio',
        data: form));
  }

  Future<Attempt> submit(String attemptId, String explainLang) async =>
      Attempt.fromJson(await _call(() => _dio.post<Object?>(
          'attempts/$attemptId/submit',
          data: {'explainLang': explainLang})));

  Future<Map<String, dynamic>> _call(
      Future<Response<Object?>> Function() req) async {
    try {
      final raw = (await req()).data;
      if (raw is Map<String, dynamic>) {
        final inner = raw['data'];
        return inner is Map<String, dynamic> ? inner : raw;
      }
      throw const GradingFailure('Phản hồi từ máy chủ không hợp lệ.');
    } on DioException catch (e) {
      throw GradingFailure(GradingRemoteService.errorMessage(e));
    }
  }
}
