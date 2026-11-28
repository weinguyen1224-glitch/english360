import 'package:flutter/material.dart';
import 'package:flutter_template/flavors/flavor_config.dart';
import 'package:flutter_template/presentation/base/theme/color/color_palette.dart';
import 'package:google_fonts/google_fonts.dart';

final material3LightTheme = buildTheme(lightColorScheme);

final material3DarkTheme = buildTheme(darkColorScheme);

const _radius = BorderRadius.all(Radius.circular(20));

ThemeData buildTheme(ColorScheme cs) {
  final base = ThemeData(useMaterial3: true, colorScheme: cs);
  // Tiêu đề serif Fraunces (chất "sổ tay"), nội dung Be Vietnam Pro (dấu tiếng Việt chuẩn).
  // ponytail: google_fonts tải font lần đầu qua mạng rồi cache; offline thì rơi về font hệ thống.
  // Muốn chắc chắn offline: copy .ttf vào assets/google_fonts/.
  final textTheme = FlavorConfig.values.useGoogleFonts
      ? _warmText(base.textTheme)
      : base.textTheme;
  final buttonShape = WidgetStatePropertyAll(
    RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
  );
  const buttonSize = WidgetStatePropertyAll(Size(64, 52));
  final buttonText = WidgetStatePropertyAll(
    textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w600),
  );

  return base.copyWith(
    textTheme: textTheme,
    scaffoldBackgroundColor: cs.surface,
    splashFactory: InkSparkle.splashFactory,
    appBarTheme: AppBarTheme(
      backgroundColor: cs.surface,
      surfaceTintColor: Colors.transparent,
      scrolledUnderElevation: 0,
      centerTitle: false,
      titleTextStyle: textTheme.headlineSmall
          ?.copyWith(fontWeight: FontWeight.w600, color: cs.onSurface),
    ),
    cardTheme: CardThemeData(
      elevation: 0,
      margin: EdgeInsets.zero,
      color: cs.surfaceContainerLow,
      shape: RoundedRectangleBorder(
        borderRadius: _radius,
        side: BorderSide(color: cs.outlineVariant),
      ),
    ),
    listTileTheme: ListTileThemeData(
      shape: const RoundedRectangleBorder(borderRadius: _radius),
      iconColor: cs.primary,
    ),
    progressIndicatorTheme: ProgressIndicatorThemeData(
      color: cs.primary,
      linearTrackColor: cs.surfaceContainerHighest,
      linearMinHeight: 6,
      borderRadius: BorderRadius.circular(99),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: ButtonStyle(
          shape: buttonShape, minimumSize: buttonSize, textStyle: buttonText),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: ButtonStyle(
          shape: buttonShape, minimumSize: buttonSize, textStyle: buttonText),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: cs.surfaceContainerLow,
      contentPadding: const EdgeInsets.all(16),
      border: OutlineInputBorder(
        borderRadius: _radius,
        borderSide: BorderSide(color: cs.outlineVariant),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: _radius,
        borderSide: BorderSide(color: cs.outlineVariant),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: _radius,
        borderSide: BorderSide(color: cs.primary, width: 2),
      ),
    ),
    chipTheme: base.chipTheme.copyWith(
      shape: const StadiumBorder(),
      side: BorderSide(color: cs.outlineVariant),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: cs.surfaceContainerLow,
      indicatorColor: cs.primaryContainer,
      surfaceTintColor: Colors.transparent,
      height: 68,
      labelTextStyle: WidgetStatePropertyAll(
        textTheme.labelMedium?.copyWith(fontWeight: FontWeight.w600),
      ),
    ),
    bottomSheetTheme: const BottomSheetThemeData(
      showDragHandle: true,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
    ),
    dividerTheme: DividerThemeData(color: cs.outlineVariant, space: 1),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      backgroundColor: cs.onSurface,
      contentTextStyle: textTheme.bodyMedium?.copyWith(color: cs.surface),
      shape: const RoundedRectangleBorder(borderRadius: _radius),
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: cs.surfaceContainerLow,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.all(Radius.circular(28))),
    ),
    popupMenuTheme: PopupMenuThemeData(color: cs.surfaceContainer),
  );
}

TextTheme _warmText(TextTheme base) {
  final body = GoogleFonts.beVietnamProTextTheme(base);
  final display = GoogleFonts.frauncesTextTheme(base);
  TextStyle? serif(TextStyle? s) => s?.copyWith(letterSpacing: -0.3);
  return body.copyWith(
    displayLarge: serif(display.displayLarge),
    displayMedium: serif(display.displayMedium),
    displaySmall: serif(display.displaySmall),
    headlineLarge: serif(display.headlineLarge),
    headlineMedium: serif(display.headlineMedium),
    headlineSmall: serif(display.headlineSmall),
    titleLarge: serif(display.titleLarge),
  );
}
