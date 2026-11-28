import 'package:flutter/material.dart';

/// Bảng màu warm-minimal của English360: giấy kem, mực nâu, đất nung, xô thơm, mù tạt.
/// Màn hình nên lấy màu từ `Theme.of(context).colorScheme` hoặc [Warm], tránh hardcode.
abstract final class Warm {
  static const cream = Color(0xFFFBF6EE);
  static const paper = Color(0xFFF4ECE0);
  static const sand = Color(0xFFE9DCC9);
  static const ink = Color(0xFF2B2420);
  static const inkSoft = Color(0xFF6F625A);

  static const terracotta = Color(0xFFC8553D);
  static const sage = Color(0xFF7A8B6F);
  static const mustard = Color(0xFFE0A43B);
  static const clay = Color(0xFFB07D62);
  static const plum = Color(0xFF8A5A6B);
  static const olive = Color(0xFF8C8A4E);

  static const night = Color(0xFF1C1917);
  static const nightCard = Color(0xFF27221F);
  static const nightLine = Color(0xFF3D3530);
}

/// Giữ tên `seed` cho code cũ.
const seed = Warm.terracotta;

final lightColorScheme = ColorScheme.fromSeed(
  seedColor: Warm.terracotta,
).copyWith(
  primary: Warm.terracotta,
  onPrimary: Colors.white,
  primaryContainer: const Color(0xFFF6DCD3),
  onPrimaryContainer: const Color(0xFF5A1F12),
  secondary: Warm.sage,
  onSecondary: Colors.white,
  secondaryContainer: const Color(0xFFE2E8DA),
  onSecondaryContainer: const Color(0xFF2E3A27),
  tertiary: Warm.mustard,
  onTertiary: Warm.ink,
  tertiaryContainer: const Color(0xFFF8E6C2),
  onTertiaryContainer: const Color(0xFF4D3708),
  surface: Warm.cream,
  onSurface: Warm.ink,
  onSurfaceVariant: Warm.inkSoft,
  surfaceContainerLowest: Colors.white,
  surfaceContainerLow: const Color(0xFFFFFBF5),
  surfaceContainer: Warm.paper,
  surfaceContainerHigh: const Color(0xFFEFE5D7),
  surfaceContainerHighest: Warm.sand,
  outline: const Color(0xFFA8998C),
  outlineVariant: const Color(0xFFE6DACB),
);

final darkColorScheme = ColorScheme.fromSeed(
  seedColor: Warm.terracotta,
  brightness: Brightness.dark,
).copyWith(
  primary: const Color(0xFFE8826B),
  onPrimary: const Color(0xFF3B130A),
  primaryContainer: const Color(0xFF6B2C1E),
  onPrimaryContainer: const Color(0xFFFFDBD1),
  secondary: const Color(0xFFA9B99D),
  secondaryContainer: const Color(0xFF3B4733),
  onSecondaryContainer: const Color(0xFFE2E8DA),
  tertiary: const Color(0xFFF0C069),
  tertiaryContainer: const Color(0xFF5C430F),
  onTertiaryContainer: const Color(0xFFF8E6C2),
  surface: Warm.night,
  onSurface: const Color(0xFFF1E8DE),
  onSurfaceVariant: const Color(0xFFC9BBAE),
  surfaceContainerLowest: const Color(0xFF151210),
  surfaceContainerLow: Warm.nightCard,
  surfaceContainer: const Color(0xFF2C2622),
  surfaceContainerHigh: const Color(0xFF332C28),
  surfaceContainerHighest: const Color(0xFF3D3530),
  outline: const Color(0xFF8A7B70),
  outlineVariant: Warm.nightLine,
);
