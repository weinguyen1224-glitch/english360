import 'package:flutter/foundation.dart';

abstract final class TabEntranceSignals {
  static final exam = ValueNotifier(0);
  static final vocabulary = ValueNotifier(0);

  static void notifySelection(int index) {
    switch (index) {
      case 1:
        exam.value++;
      case 2:
        vocabulary.value++;
    }
  }
}
