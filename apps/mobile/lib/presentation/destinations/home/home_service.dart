import 'package:dio/dio.dart';
import 'package:flutter_template/presentation/destinations/home/home_models.dart';
import 'package:get_it/get_it.dart';

class HomeFailure implements Exception {
  final String message;
  const HomeFailure(this.message);
}

class HomeRemoteService {
  final Dio _dio;
  final bool fallbackOnNotFound;

  const HomeRemoteService({
    required Dio dio,
    this.fallbackOnNotFound = false,
  }) : _dio = dio;

  factory HomeRemoteService.fromGetIt() {
    if (GetIt.I.isRegistered<HomeRemoteService>()) {
      return GetIt.I<HomeRemoteService>();
    }
    return HomeRemoteService(
      dio: GetIt.I<Dio>(),
      fallbackOnNotFound: true,
    );
  }

  Future<HomeDashboardData> fetchDashboard() async {
    try {
      final responses = await Future.wait([
        _dio.get<Object?>('daily/today'),
        _dio.get<Object?>('stats/me'),
      ]);

      final dailyMap = _unwrapData(responses[0].data);
      final statsMap = _unwrapData(responses[1].data);

      return HomeDashboardData(
        daily: DailyTodaySummary.fromJson(dailyMap),
        stats: SkillBands.fromJson(statsMap),
      );
    } on DioException catch (error) {
      if (fallbackOnNotFound && error.response?.statusCode == 404) {
        return HomeDashboardData.sample();
      }
      throw HomeFailure(_mapDioError(error));
    } catch (error) {
      if (error is HomeFailure) rethrow;
      throw const HomeFailure('Không thể tải dữ liệu trang chủ.');
    }
  }

  Map<String, dynamic> _unwrapData(Object? raw) {
    if (raw is Map<String, dynamic>) {
      final inner = raw['data'];
      if (inner is Map<String, dynamic>) return inner;
      return raw;
    }
    throw const HomeFailure('Phản hồi từ máy chủ không hợp lệ.');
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
    return 'Lỗi tải dữ liệu (${status ?? 'mạng'}). Vui lòng thử lại.';
  }
}
