import 'package:flutter/material.dart';

/// Màu thương hiệu English360. Đổi 1 dòng này là đổi màu toàn app.
const seed = Color(0xFF3056D3);

final lightColorScheme = ColorScheme.fromSeed(seedColor: seed);

final darkColorScheme =
    ColorScheme.fromSeed(seedColor: seed, brightness: Brightness.dark);
