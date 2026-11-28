import 'package:dio/dio.dart';
import 'package:flutter_template/presentation/destinations/history/history_models.dart';
import 'package:get_it/get_it.dart';

class HistoryFailure implements Exception {
  final String message;
  const HistoryFailure(this.message);
}

class HistoryRemoteService {
  final Dio _dio;
  final bool fallbackOnNotFound;

  const HistoryRemoteService({
    required Dio dio,
    this.fallbackOnNotFound = false,
  }) : _dio = dio;

  factory HistoryRemoteService.fromGetIt() {
    if (GetIt.I.isRegistered<HistoryRemoteService>()) {
      return GetIt.I<HistoryRemoteService>();
    }
    return HistoryRemoteService(
      dio: GetIt.I<Dio>(),
      fallbackOnNotFound: true,
    );
  }

  Future<HistoryProgressData> fetchProgress() async {
    try {
      final responses = await Future.wait([
        _dio.get<Object?>('stats/me'),
        _dio.get<Object?>('attempts', queryParameters: {'mine': 'true'}),
      ]);

      final statsMap = _unwrapMap(responses[0].data);
      final attemptsList = _unwrapList(responses[1].data);

      return HistoryProgressData.fromApi(
        statsJson: statsMap,
        attemptsList: attemptsList,
      );
    } on DioException catch (error) {
      if (fallbackOnNotFound && error.response?.statusCode == 404) {
        return HistoryProgressData.sample();
      }
      throw HistoryFailure(_mapDioError(error));
    } catch (error) {
      if (error is HistoryFailure) rethrow;
      throw const HistoryFailure('Không thể tải dữ liệu tiến độ.');
    }
  }

  Map<String, dynamic> _unwrapMap(Object? raw) {
    if (raw is Map<String, dynamic>) {
      final inner = raw['data'];
      if (inner is Map<String, dynamic>) return inner;
      return raw;
    }
    throw const HistoryFailure('Dữ liệu thống kê không hợp lệ.');
  }

  List<dynamic> _unwrapList(Object? raw) {
    if (raw is List) return raw;
    if (raw is Map<String, dynamic>) {
      final inner = raw['data'];
      if (inner is List) return inner;
      if (inner is Map<String, dynamic> && inner['items'] is List) {
        return inner['items'] as List;
      }
    }
    throw const HistoryFailure('Dữ liệu lịch sử bài làm không hợp lệ.');
  }

  String _mapDioError(DioException error) {
    final status = error.response?.statusCode;
    if (status == 401) {
      return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
    }
    if (error.type == DioExceptionType.connectionTimeout ||
        error.type == DioExceptionType.receiveTimeout ||
        error.type == DioExceptionType.sendTimeout) {
      return 'Kết nối hết thời gian chờ. Kéo xuống để thử lại.';
    }
    if (error.type == DioExceptionType.connectionError) {
      return 'Không thể kết nối máy chủ. Kiểm tra mạng và thử lại.';
    }
    return 'Lỗi tải tiến độ (${status ?? 'mạng'}). Vui lòng thử lại.';
  }
}
