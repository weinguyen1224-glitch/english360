import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/presentation/base/widgets/placeholder_body.dart';

@RoutePage()
class PracticeSetupPage extends StatelessWidget {
  const PracticeSetupPage({super.key});

  @override
  Widget build(BuildContext context) {
    return const PlaceholderBody(title: 'Luyện quiz', owner: 'Đăng', task: 'A5');
  }
}
