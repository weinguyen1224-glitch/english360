import 'package:dio/dio.dart';
import 'package:flutter_template/services/grading/grading_models.dart';

class GradingFailure implements Exception {
  final String message;
  const GradingFailure(this.message);

  @override
  String toString() => message;
}

/// Gọi API chấm bài. Dio dùng chung (đã gắn JWT + auto refresh, timeout 90s).
class GradingRemoteService {
  final Dio _dio;

  GradingRemoteService({required Dio dio}) : _dio = dio;

  Future<WritingGrade> gradeWriting({
    required String taskType,
    required String prompt,
    required String essay,
    required String explainLang,
  }) async {
    final data = await _post('ai/grade/writing', {
      'taskType': taskType,
      'prompt': prompt,
      'essay': essay,
      'explainLang': explainLang,
    });
    return WritingGrade.fromJson(data, essay: essay);
  }

  /// `wavPath`: file WAV 16 kHz mono do màn Speaking ghi.
  Future<SpeakingGrade> gradeSpeaking({
    required String wavPath,
    required String questionText,
    required String mode,
    required String explainLang,
  }) async {
    final data = await _post(
      'ai/grade/speaking',
      FormData.fromMap({
        'file': await MultipartFile.fromFile(wavPath,
            filename: 'answer.wav', contentType: DioMediaType('audio', 'wav')),
        'questionText': questionText,
        'mode': mode,
        'explainLang': explainLang,
      }),
    );
    return SpeakingGrade.fromJson(data);
  }

  Future<Map<String, dynamic>> _post(String path, Object body) async {
    try {
      final res = await _dio.post<Object?>(path, data: body);
      final json = res.data;
      if (json is Map<String, dynamic> &&
          json['data'] is Map<String, dynamic>) {
        return json['data'] as Map<String, dynamic>;
      }
      throw const GradingFailure('Phản hồi chấm bài không hợp lệ.');
    } on DioException catch (e) {
      throw GradingFailure(errorMessage(e));
    }
  }

  /// Backend trả `{ message: { message: string | string[] } }` (HttpExceptionsFilter).
  static String errorMessage(DioException e) {
    final status = e.response?.statusCode;
    final body = e.response?.data;
    Object? msg = body is Map ? body['message'] : null;
    if (msg is Map) msg = msg['message'];
    if (msg is List) msg = msg.join('\n');
    if (status == 429) return 'Bạn chấm quá nhanh, đợi 1 phút rồi thử lại.';
    if (msg is String && msg.isNotEmpty) return msg;
    switch (e.type) {
      case DioExceptionType.connectionTimeout:
      case DioExceptionType.sendTimeout:
      case DioExceptionType.receiveTimeout:
        return 'Máy chủ phản hồi quá lâu. Vui lòng thử lại.';
      case DioExceptionType.connectionError:
        return 'Không kết nối được máy chủ. Kiểm tra mạng.';
      default:
        return 'Chấm bài thất bại. Vui lòng thử lại.';
    }
  }
}
