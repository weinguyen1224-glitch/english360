import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/presentation/base/widgets/placeholder_body.dart';

@RoutePage()
class QuizPage extends StatelessWidget {
  final String sessionId;
  const QuizPage({
    super.key,
    @PathParam('sessionId') required this.sessionId,
  });

  @override
  Widget build(BuildContext context) {
    return const PlaceholderBody(title: 'Quiz', owner: 'Đăng', task: 'A5');
  }
}
