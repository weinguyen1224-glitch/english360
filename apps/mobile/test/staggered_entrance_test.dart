import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_template/presentation/base/animations/staggered_entrance.dart';

void main() {
  testWidgets('entrance animation fades and slides content into place',
      (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: StaggeredEntrance(
          enabled: true,
          delay: Duration.zero,
          beginOffset: Offset(-0.08, 0),
          child: Text('Animated item'),
        ),
      ),
    );

    final fadeFinder = find.descendant(
      of: find.byType(StaggeredEntrance),
      matching: find.byType(FadeTransition),
    );
    final slideFinder = find.descendant(
      of: find.byType(StaggeredEntrance),
      matching: find.byType(SlideTransition),
    );
    final fade = tester.widget<FadeTransition>(fadeFinder);
    expect(fade.opacity.value, 0);
    final slide = tester.widget<SlideTransition>(slideFinder);
    expect(slide.position.value, const Offset(-0.08, 0));

    await tester.pump(const Duration(milliseconds: 400));
    final completedFade = tester.widget<FadeTransition>(fadeFinder);
    expect(completedFade.opacity.value, 1);
    final completedSlide = tester.widget<SlideTransition>(slideFinder);
    expect(completedSlide.position.value, Offset.zero);
  });

  testWidgets('entrance animation can be disabled', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: StaggeredEntrance(
          enabled: false,
          delay: Duration.zero,
          beginOffset: Offset(0, 0.08),
          child: Text('Static item'),
        ),
      ),
    );

    final fade = tester.widget<FadeTransition>(find.descendant(
      of: find.byType(StaggeredEntrance),
      matching: find.byType(FadeTransition),
    ));
    expect(fade.opacity.value, 1);
  });
}
