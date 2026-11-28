import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter_template/presentation/destinations/settings/settings_store.dart';
import 'package:flutter_template/services/exam/exam_models.dart';
import 'package:flutter_template/services/grading/grading_remote_service.dart';
import 'package:get_it/get_it.dart';
import 'package:shared_preferences/shared_preferences.dart';

class ExamFailure implements Exception {
  final String message;
  final int? status;
  const ExamFailure(this.message, {this.status});

  @override
  String toString() => message;
}

class ExamService {
  final Dio _dio;
  final SharedPreferences _prefs;

  ExamService({Dio? dio, SharedPreferences? prefs})
      : _dio = dio ?? GetIt.I<Dio>(),
        _prefs = prefs ?? GetIt.I<SharedPreferences>();

  /// Ghép audioUrl tương đối với origin của baseUrl (bỏ prefix path như `/api/v1`):
  /// `/seed/x.mp3` + `http://h:3000/api/` -> `http://h:3000/seed/x.mp3`.
  String absoluteUrl(String url) =>
      Uri.parse(_dio.options.baseUrl).resolve(url).toString();

  String get explainLang => UserSettingsStore(_prefs).load().explainLang;

  Future<Paged<TestSummary>> listTests({
    String? skill,
    String? level,
    int page = 1,
    int size = 20,
  }) =>
      _call(() async {
        final res = await _dio.get<Object?>('tests', queryParameters: {
          if (skill != null) 'skill': skill,
          if (level != null) 'level': level,
          'page': page,
          'size': size,
        });
        return Paged.fromJson(_unwrap(res.data), TestSummary.fromJson);
      });

  Future<TestDetail> getTest(String id) => _call(() async {
        final res = await _dio.get<Object?>('tests/$id');
        return TestDetail.fromJson(_unwrap(res.data));
      });

  Future<Attempt> getAttempt(String id) => _call(() async {
        final res = await _dio.get<Object?>('attempts/$id');
        return Attempt.fromJson(_unwrap(res.data));
      });

  String _attemptKey(String testId) => 'exam:attempt:$testId';
  String _pendingKey(String attemptId) => 'exam:pending:$attemptId';
  String _flagKey(String attemptId) => 'exam:flags:$attemptId';
  String _modeKey(String testId) => 'exam:practice:$testId';

  /// Chế độ đã chọn cho bài đang dở (null = chưa chọn).
  bool? savedPractice(String testId) => _prefs.getBool(_modeKey(testId));

  Future<void> savePractice(String testId, bool practice) =>
      _prefs.setBool(_modeKey(testId), practice);

  /// Làm tiếp bài dở (id lưu cục bộ, hoặc từ server), không có thì tạo mới.
  Future<Attempt> startOrResume(String testId) async {
    final saved = _prefs.getString(_attemptKey(testId));
    if (saved != null) {
      try {
        final a = await getAttempt(saved);
        if (a.inProgress && !_expired(a)) return a;
      } on ExamFailure catch (e) {
        if (e.status == null) rethrow; // mất mạng: báo lỗi để thử lại
      }
      await _prefs.remove(_attemptKey(testId));
    }
    final a = await _call(() async {
      // Server cũng trả lại bài dở nếu có; gọi list trước để chắc chắn khi id cục bộ mất.
      final list = await _dio.get<Object?>('attempts', queryParameters: {
        'mine': 'true',
        'status': 'in_progress',
        'size': 50
      });
      final page = Paged.fromJson(_unwrap(list.data), (j) => j);
      final match = page.items.where((j) => j['testId'] == testId).firstOrNull;
      if (match != null) {
        final full = await getAttempt(match['id'] as String);
        if (full.inProgress && !_expired(full)) return full;
      }
      final res =
          await _dio.post<Object?>('attempts', data: {'testId': testId});
      return Attempt.fromJson(_unwrap(res.data));
    });
    await _prefs.setString(_attemptKey(testId), a.id);
    return a;
  }

  bool _expired(Attempt a) =>
      a.deadlineAt != null && a.deadlineAt!.isBefore(DateTime.now());

  Map<String, String> pendingAnswers(String attemptId) {
    final raw = _prefs.getString(_pendingKey(attemptId));
    if (raw == null) return {};
    return (jsonDecode(raw) as Map<String, dynamic>)
        .map((k, v) => MapEntry(k, v.toString()));
  }

  Future<void> _setPending(String attemptId, Map<String, String> m) => m.isEmpty
      ? _prefs.remove(_pendingKey(attemptId))
      : _prefs.setString(_pendingKey(attemptId), jsonEncode(m));

  /// Lưu 1 câu. Lỗi mạng thì xếp hàng; thành công thì gửi nốt hàng đợi.
  /// Trả về số câu còn chờ gửi.
  Future<int> saveAnswer(
      String attemptId, String questionId, String value) async {
    final pending = pendingAnswers(attemptId)..[questionId] = value;
    await _setPending(attemptId, pending);
    return flush(attemptId);
  }

  Future<int> flush(String attemptId) async {
    final pending = pendingAnswers(attemptId);
    for (final e in pending.entries.toList()) {
      try {
        await _dio.put<Object?>('attempts/$attemptId/answers',
            data: {'questionId': e.key, 'value': e.value});
        pending.remove(e.key);
      } on DioException catch (err) {
        final status = err.response?.statusCode;
        // 4xx (vd 409 đã nộp/quá hạn) gửi lại cũng vô ích: bỏ khỏi hàng đợi.
        if (status != null && status >= 400 && status < 500) {
          pending.remove(e.key);
          continue;
        }
        break;
      }
    }
    await _setPending(attemptId, pending);
    return pending.length;
  }

  Set<String> flags(String attemptId) =>
      (_prefs.getStringList(_flagKey(attemptId)) ?? const []).toSet();

  Future<void> setFlags(String attemptId, Set<String> f) =>
      _prefs.setStringList(_flagKey(attemptId), f.toList());

  Future<Attempt> submit(String attemptId, String testId) async {
    await flush(attemptId);
    final a = await _call(() async {
      final res = await _dio.post<Object?>('attempts/$attemptId/submit',
          data: {'explainLang': explainLang});
      return Attempt.fromJson(_unwrap(res.data));
    });
    await _prefs.remove(_attemptKey(testId));
    await _prefs.remove(_pendingKey(attemptId));
    await _prefs.remove(_flagKey(attemptId));
    await _prefs.remove(_modeKey(testId));
    return a;
  }

  Future<String> hint(String questionId, int level, {String? attemptId}) =>
      _call(() async {
        final res = await _dio.post<Object?>('questions/$questionId/hint',
            data: {
              'level': level,
              if (attemptId != null) 'attemptId': attemptId
            });
        return _unwrap(res.data)['hint'] as String? ?? '';
      });

  static final _explainCache = <String, Explanation>{};

  Future<Explanation> explain(String questionId, String lang,
      {String? userAnswer}) async {
    final key = '$questionId:$lang';
    final cached = _explainCache[key];
    if (cached != null) return cached;
    final e = await _call(() async {
      final res =
          await _dio.post<Object?>('questions/$questionId/explain', data: {
        'explainLang': lang,
        if (userAnswer != null && userAnswer.isNotEmpty)
          'userAnswer': userAnswer,
      });
      return Explanation.fromJson(_unwrap(res.data));
    });
    return _explainCache[key] = e;
  }

  Future<T> _call<T>(Future<T> Function() f) async {
    try {
      return await f();
    } on DioException catch (e) {
      throw ExamFailure(_mapDioError(e), status: e.response?.statusCode);
    } on ExamFailure {
      rethrow;
    } catch (_) {
      throw const ExamFailure('Phản hồi từ máy chủ không hợp lệ.');
    }
  }

  Map<String, dynamic> _unwrap(Object? raw) {
    if (raw is Map<String, dynamic>) {
      final inner = raw['data'];
      return inner is Map<String, dynamic> ? inner : raw;
    }
    throw const ExamFailure('Phản hồi từ máy chủ không hợp lệ.');
  }

  String _mapDioError(DioException error) {
    final status = error.response?.statusCode;
    final body = error.response?.data;
    if (body is Map && body['message'] != null && status != 429) {
      return GradingRemoteService.errorMessage(error);
    }
    if (status == 401) {
      return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
    }
    if (status == 404) return 'Không tìm thấy dữ liệu.';
    if (status == 409) return 'Bài đã nộp hoặc đã quá hạn.';
    if (status == 429) return 'Bạn thao tác quá nhanh. Thử lại sau ít phút.';
    if (error.type == DioExceptionType.connectionTimeout ||
        error.type == DioExceptionType.receiveTimeout ||
        error.type == DioExceptionType.sendTimeout) {
      return 'Kết nối hết thời gian chờ. Vui lòng thử lại.';
    }
    if (error.type == DioExceptionType.connectionError) {
      return 'Không thể kết nối máy chủ. Kiểm tra mạng và thử lại.';
    }
    return 'Lỗi tải dữ liệu (${status ?? 'mạng'}). Vui lòng thử lại.';
  }
}
