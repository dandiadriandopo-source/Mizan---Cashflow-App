package com.dompetku.app;

/** Penyedia widget layar utama (didaftarkan di AndroidManifest). Isinya digambar MizanWidgets. */
public final class MizanWidgetProviders {
    private MizanWidgetProviders() {}

    public static class Balance extends MizanWidgetBase {
        @Override
        MizanWidgets.Kind kind() {
            return MizanWidgets.Kind.BALANCE;
        }
    }

    public static class Budget extends MizanWidgetBase {
        @Override
        MizanWidgets.Kind kind() {
            return MizanWidgets.Kind.BUDGET;
        }
    }

    public static class Cash extends MizanWidgetBase {
        @Override
        MizanWidgets.Kind kind() {
            return MizanWidgets.Kind.CASH;
        }
    }

    public static class Goal extends MizanWidgetBase {
        @Override
        MizanWidgets.Kind kind() {
            return MizanWidgets.Kind.GOAL;
        }
    }

    public static class Bills extends MizanWidgetBase {
        @Override
        MizanWidgets.Kind kind() {
            return MizanWidgets.Kind.BILLS;
        }
    }

    public static class Scan extends MizanWidgetBase {
        @Override
        MizanWidgets.Kind kind() {
            return MizanWidgets.Kind.SCAN;
        }
    }

    public static class Quick extends MizanWidgetBase {
        @Override
        MizanWidgets.Kind kind() {
            return MizanWidgets.Kind.QUICK;
        }
    }

    public static class Payday extends MizanWidgetBase {
        @Override
        MizanWidgets.Kind kind() {
            return MizanWidgets.Kind.PAYDAY;
        }
    }

    public static class Limit extends MizanWidgetBase {
        @Override
        MizanWidgets.Kind kind() {
            return MizanWidgets.Kind.LIMIT;
        }
    }

    public static class Suggest extends MizanWidgetBase {
        @Override
        MizanWidgets.Kind kind() {
            return MizanWidgets.Kind.SUGGEST;
        }
    }
}
