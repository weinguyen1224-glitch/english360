import 'package:flutter_template/presentation/base/theme/theme_view_model.dart';
import 'package:flutter_template/presentation/base/theme/theme_view_model_impl.dart';
import 'package:flutter_template/presentation/destinations/auth/login/login_view_model.dart';
import 'package:flutter_template/domain/auth/register_use_case.dart';
import 'package:get_it/get_it.dart';

extension PresentationModule on GetIt {
  void presentationModule() {
    registerFactory<RegisterUseCase>(
        () => RegisterUseCase(repository: get()));
    registerFactory<LoginViewModel>(
        () => LoginViewModel(login: get(), repository: get()));

    // theme
    registerFactory<ThemeViewModel>(() => ThemeViewModelImpl(
          themeInteractor: get(),
        ));
  }
}
