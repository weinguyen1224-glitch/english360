import 'package:dio/dio.dart';
import 'package:flutter_template/repository/auth/auth_repository.dart';
import 'package:flutter_template/repository/grading/grading_result_store.dart';
import 'package:flutter_template/services/auth/auth_remote_service.dart';
import 'package:flutter_template/services/base/di/dio_provider.dart';
import 'package:flutter_template/services/base/dio/interceptors/auth_interceptor.dart';
import 'package:flutter_template/services/grading/grading_remote_service.dart';
import 'package:flutter_template/services/preferences/preferences_service.dart';
import 'package:flutter_template/services/preferences/preferences_service_impl.dart';
import 'package:get_it/get_it.dart';

extension ServiceModule on GetIt {
  void serviceModule() {
    registerLazySingleton<AuthRemoteService>(AuthRemoteService.fromEnvironment);

    // Dio dùng chung cho mọi API backend (đã gắn JWT + auto refresh).
    // Feature service: `registerLazySingleton(() => XRemoteService(dio: get()))`.
    registerLazySingleton<Dio>(
      () => provideDio(interceptors: [
        AuthInterceptor(auth: get<AuthRepository>, dio: get<Dio>),
      ]),
    );

    registerLazySingleton(() => GradingRemoteService(dio: get()));
    registerLazySingleton(GradingResultStore.new);

    // Shared Preferences
    registerLazySingleton<PreferencesService>(() => PreferencesServiceImpl(
          sharedPreferences: get(),
        ));
  }
}
