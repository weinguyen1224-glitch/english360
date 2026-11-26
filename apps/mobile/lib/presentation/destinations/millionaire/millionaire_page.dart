import 'package:auto_route/auto_route.dart';
import 'package:flutter/material.dart';
import 'package:flutter_template/presentation/base/widgets/placeholder_body.dart';

@RoutePage()
class MillionairePage extends StatelessWidget {
  const MillionairePage({super.key});

  @override
  Widget build(BuildContext context) {
    return const PlaceholderBody(title: 'Ai là triệu phú', owner: 'Duy', task: 'D7');
  }
}
