import 'package:dio/dio.dart';
import 'package:flutter_template/flavors/flavor_config.dart';

Dio provideDio({List<Interceptor> interceptors = const []}) {
  final dio = Dio(BaseOptions(
    baseUrl: FlavorConfig.values.apiBaseUrl,
    // Render free ngủ sau 15 phút: request đầu có thể mất ~50s.
    connectTimeout: const Duration(seconds: 90),
    // Chấm Writing/Speaking bằng AI có thể mất tới ~60s.
    receiveTimeout: const Duration(seconds: 90),
    contentType: Headers.jsonContentType,
  ));

  dio.interceptors.addAll(interceptors);

  if (FlavorConfig.values.showLogs) {
    dio.interceptors.add(LogInterceptor(requestBody: true, responseBody: true));
  }

  return dio;
}
