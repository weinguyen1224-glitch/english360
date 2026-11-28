import 'package:dio/dio.dart';
import 'package:flutter_template/presentation/destinations/settings/settings_store.dart';
import 'package:flutter_template/services/grading/grading_remote_service.dart';
import 'package:flutter_template/services/practice/practice_models.dart';
import 'package:get_it/get_it.dart';
import 'package:shared_preferences/shared_preferences.dart';

class PracticeFailure implements Exception {
  final String message;
  final int? status;
  const PracticeFailure(this.message, [this.status]);
}

class PracticeService {
  final Dio _dio;

  PracticeService([Dio? dio]) : _dio = dio ?? GetIt.I<Dio>();

  static String explainLang() {
    if (!GetIt.I.isRegistered<SharedPreferences>()) return 'vi';
    return UserSettingsStore(GetIt.I<SharedPreferences>()).load().explainLang;
  }

  Future<List<PracticeTopic>> topics() => _run(() async {
        final res = await _dio.get<Object?>('practice/topics');
        final data = _unwrap(res.data);
        if (data is! List) {
          throw const PracticeFailure('Dữ liệu chủ đề không hợp lệ.');
        }
        return data
            .whereType<Map>()
            .map((e) => PracticeTopic.fromJson(Map<String, dynamic>.from(e)))
            .toList();
      });

  Future<PracticeSession> create({
    required String source,
    String? topic,
    required int count,
    int? secondsPerQuestion,
  }) =>
      _run(() async {
        final res = await _dio.post<Object?>(
          'practice/sessions',
          data: {
            'source': source,
            if (topic != null && topic.trim().isNotEmpty) 'topic': topic.trim(),
            'count': count,
            if (secondsPerQuestion != null)
              'secondsPerQuestion': secondsPerQuestion,
            'explainLang': explainLang(),
          },
          // AI có thể mất vài chục giây.
          options: Options(receiveTimeout: const Duration(seconds: 120)),
        );
        return PracticeSession.fromJson(_map(res.data));
      });

  Future<PracticeSession> get(String id) => _run(() async {
        final res = await _dio.get<Object?>('practice/sessions/$id');
        return PracticeSession.fromJson(_map(res.data));
      });

  Future<PracticeAnswerResult> answer(
    String sessionId,
    String questionId,
    String value,
  ) =>
      _run(() async {
        final res = await _dio.post<Object?>(
          'practice/sessions/$sessionId/answer',
          data: {'questionId': questionId, 'value': value},
          options: Options(receiveTimeout: const Duration(seconds: 45)),
        );
        return PracticeAnswerResult.fromJson(_map(res.data));
      });

  Future<PracticeSession> retry(String sessionId) => _run(() async {
        final res =
            await _dio.post<Object?>('practice/sessions/$sessionId/retry');
        return PracticeSession.fromJson(_map(res.data));
      });

  Future<String> hint(String sessionId, String questionId, int level) =>
      _run(() async {
        final res = await _dio.post<Object?>(
          'practice/sessions/$sessionId/hint',
          data: {'questionId': questionId, 'level': level},
          options: Options(receiveTimeout: const Duration(seconds: 45)),
        );
        final hint = _map(res.data)['hint']?.toString() ?? '';
        if (hint.isEmpty) {
          throw const PracticeFailure('Chưa có gợi ý cho câu này.');
        }
        return hint;
      });

  Future<T> _run<T>(Future<T> Function() body) async {
    try {
      return await body();
    } on PracticeFailure {
      rethrow;
    } on DioException catch (e) {
      throw PracticeFailure(_mapDioError(e), e.response?.statusCode);
    } catch (_) {
      throw const PracticeFailure('Đã xảy ra lỗi không xác định.');
    }
  }

  Object? _unwrap(Object? raw) =>
      raw is Map && raw.containsKey('data') ? raw['data'] : raw;

  Map<String, dynamic> _map(Object? raw) {
    final data = _unwrap(raw);
    if (data is Map) return Map<String, dynamic>.from(data);
    throw const PracticeFailure('Phản hồi từ máy chủ không hợp lệ.');
  }

  String _mapDioError(DioException error) {
    final status = error.response?.statusCode;
    if (status == 401) {
      return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
    }
    if (status == 429) {
      return 'Bạn thao tác quá nhanh. Đợi một chút rồi thử lại.';
    }
    if (status == 502) {
      return 'AI tạo câu chưa thành công. Hãy thử lại hoặc đổi chủ đề.';
    }
    return GradingRemoteService.errorMessage(error);
  }
}
