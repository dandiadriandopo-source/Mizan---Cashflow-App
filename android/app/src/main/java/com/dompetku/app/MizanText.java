package com.dompetku.app;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Fungsi teks murni (tanpa Android) supaya bisa diuji di JVM: penyaring rahasia, nominal, jenis transaksi, format Rupiah.
 * Aturan nominal dan jenis mengikuti notifAmounts() di www/speech-parse.js dan parseNotif() di www/notif-bank.js.
 * Hasil di sini hanya dipakai untuk kalimat saran; form yang dibuka user tetap diisi oleh parser JS.
 */
final class MizanText {
    static final String INCOME = "income";
    static final String EXPENSE = "expense";

    private static final int I = Pattern.CASE_INSENSITIVE;
    private static final String CUR = "(?:\\brp(?![a-z])\\.?|\\bidr(?![a-z]))\\s*";
    private static final Pattern MONEY = Pattern.compile(CUR + "\\d", I);
    /** Kalau ragu, buang: kehilangan satu usulan lebih baik daripada menampilkan kode rahasia. */
    private static final Pattern SECRET = Pattern.compile(
        "\\botp\\b|\\b(?:kode|code|token)\\s*(?:verifikasi|rahasia|keamanan|otp|akses|otorisasi|autentikasi|aktivasi|konfirmasi|login|masuk|sekali pakai)|\\btoken\\s+transaksi\\b"
        + "|\\b(?:verification|security|access|login|one[- ]?time)\\s*(?:code|password|pin)"
        + "|\\b(?:kode|code|token)\\b(?:\\s+(?:anda|kamu|kakak|kak|ini|adalah|is))*\\s*[:=]?\\s*\\d{4,8}\\b"
        + "|jangan\\s+(?:pernah\\s+)?(?:di)?(?:berikan|bagikan|beri\\s?tahu|beritahukan|sebarkan|kasih)"
        + "|(?:do not|don'?t|never)\\s+share|\\brahasiakan\\b"
        + "|\\bm?-?pin\\b|\\bpassword\\b|\\bpasscode\\b|\\bkata sandi\\b|\\bcv[vc]2?\\b", I);
    private static final Pattern PROMO = Pattern.compile(
        "\\b(?:promo|diskon|voucher|kupon|hadiah|undian|menangkan|klaim|gratis|hemat|penawaran|pinjaman|paylater|limit|cicilan mulai)\\b"
        + "|\\b(?:hingga|sampai|s/d|s\\.d\\.?|mulai|maks\\.?|maksimal|min\\.?|minimal)\\s+(?:dengan\\s+|dari\\s+)?" + CUR + "\\d", I);
    private static final Pattern FAILED = Pattern.compile(
        "\\b(?:gagal|ditolak|dibatalkan|kedaluwarsa|kadaluarsa|menunggu pembayaran|belum dibayar|jatuh tempo|segera bayar|tagihan (?:anda|kamu))\\b", I);

    private static final Pattern TOPUP = Pattern.compile("\\b(?:top[- ]?up|isi saldo)\\b", I);
    private static final Pattern REFUND = Pattern.compile("\\b(?:refund|pengembalian dana|dana dikembalikan|telah dikembalikan|cashback)\\b", I);
    private static final Pattern BACK = Pattern.compile("\\b(?:gagal|ditolak|dibatalkan)\\b.*\\bdikembalikan\\b", I);
    private static final Pattern ORDER = Pattern.compile("\\b(?:pesanan|order|transaksi|struk)\\b", I);
    private static final Pattern BACKUP = Pattern.compile("mizan-auto-\\d{4}-\\d{2}-\\d{2}(?:-([a-z0-9]{1,12}))?\\.json");

    private static final Pattern AMOUNT = Pattern.compile(CUR + "(\\d[\\d.,]*)(?:\\s*(rb|ribu|jt|juta)\\b)?", I);
    /** Nominal tanpa Rp (SeaBank): berpemisah ribuan dan tepat setelah kata penunjuk nominal. Sama dengan BARE_AMT di speech-parse.js. */
    private static final Pattern BARE = Pattern.compile("\\b(?:sebesar|senilai|sejumlah|nominal|menerima)\\s*:?\\s*(\\d{1,3}(?:[.,]\\d{3})+(?:[.,]\\d{2})?)(?![\\d.,]*\\d)"
        + "(?!\\s*(?:%|(?:poin|point|koin|coin|xp|usd|sgd|myr|eur|jpy|dolar|transaksi|orang|pengguna|item|pcs|kali|gb|mb|kg)\\b))", I);
    private static final Pattern BARE_WORD = Pattern.compile(BARE.pattern().replaceFirst("\\(\\?:sebesar", "(sebesar"), I);
    private static final Pattern LEFTOVER = Pattern.compile("\\bsisa\\s+saldo\\b", I);
    private static final Pattern BAL_BEFORE = Pattern.compile("(?:sisa\\s+)?(?:saldo|balance)(?!\\s+(?:senilai|sebesar|sejumlah|nominal))(?:\\s+[\\w'’/]+){0,3}(?:\\s+saat\\s+ini)?\\s*[:\\-=]?\\s*$|\\bmenjadi\\s*$", I);
    private static final Pattern BAL_USED = Pattern.compile("\\b(?:dengan|pakai|menggunakan|via|dari|lewat|ke)\\s+saldo[^:=]{0,30}$|\\bsaldo(?:\\s+[\\w'’]+){0,2}\\s+(?:bertambah|berkurang|ditambah|dipotong|terpotong)(?:\\s+(?:sebesar|senilai|sejumlah))?\\s*$", I);
    private static final Pattern FEE_BEFORE = Pattern.compile("\\b(?:biaya|admin|fee\\b|denda|pajak|potongan|hemat|diskon|poin\\b|kuota|limit|plafon|maksimal|maks)[\\w\\s]{0,18}[:\\-=]?\\s*$", I);
    private static final Pattern FEE_REAL = Pattern.compile("\\b(?:biaya|admin|denda|pajak)[\\w\\s]{0,18}[:\\-=]?\\s*$", I);
    private static final Pattern FEE_PAID = Pattern.compile("\\b(?:didebit|didebet|dipotong|terpotong|dikenakan)\\w*|\\b(?:pembayaran|bayar|membayar)\\s+(?:\\w+\\s+)?(?:pajak|denda|biaya)\\b", I);
    private static final Pattern STRONG_BEFORE = Pattern.compile("(?:senilai|sebesar|sejumlah|nominal|jumlah|total|menerima|diterima|dikirim|transfer|pembayaran|pembelian|top\\s?up|tarik|setor|dana)\\W{0,14}$", I);

    private static final Pattern RECEIVE = Pattern.compile("\\b(?:menerima|diterima|terima)\\b", I);
    private static final Pattern THANKS = Pattern.compile("\\bterima\\s?kasih\\b", I);
    private static final Pattern INC = Pattern.compile("\\b(?:menerima|diterima|terima|(?:dana|uang|saldo|transfer|transaksi) masuk|(?:sudah|telah) masuk|masuk ke (?:rekening|saldo|kantong|akun|dompet)\\w*|pemasukan|kiriman|dikirimi|kredit|dikredit(?:kan)?|cashback|refund|pengembalian dana|dikembalikan|gaji|kamu dapat|anda mendapat)\\b", I);
    private static final Pattern EXP = Pattern.compile("\\b(?:(?:transfer|uang|dana|saldo|transaksi) keluar|berhasil transfer|transfer ke|pembayaran|pembelian|belanja|bayar|membayar|dibayarkan|(?:telah|sudah|berhasil) dibayar|debit|debet|didebit(?:kan)?|didebet(?:kan)?|tarik tunai|penarikan|kirim uang|mengirim|mentransfer|terkirim|dikirim ke|pengeluaran|berkurang|dipotong|terpotong|transaksi(?: qris)? di|purchase|payment)\\b", I);
    private static final Pattern IN_SEND = Pattern.compile("\\b(?:mengirim|mentransfer|transfer|kirim)\\b[^.]{0,40}\\b(?:kepadamu|kepada\\s+(?:kamu|anda)|ke\\s+(?:rekening|kantong|saldo|akun|dompet)(?:mu|(?:\\s+\\w+){0,2}\\s+(?:kamu|anda)))\\b", I);
    private static final Pattern SELF_SEND = Pattern.compile("\\b(?:kamu|anda)\\s+(?:\\w+\\s+){0,2}(?:mengirim|mentransfer|transfer|kirim)\\b", I);
    private static final Pattern SENT = Pattern.compile("\\bpembayaran(?:mu|\\s+(?:kamu|anda|tagihan))\\b[^.]{0,60}\\b(?:diterima|terima)\\b|\\btransfer\\s+ke\\b[^.]*\\bditerima\\b|\\bditerima\\s+oleh\\s+(?!kamu|anda)", I);
    private static final Pattern CARD = Pattern.compile("\\bkartu\\s+(?:kredit|debit)\\b", I);
    private static final Pattern GROWN = Pattern.compile("\\bbertambah\\b", I);
    /** Gagal atau batal: uang tidak bergerak, kecuali dananya dikembalikan. */
    private static final Pattern NOT_DONE = Pattern.compile("\\b(?:gagal|ditolak|dibatalkan|(?:tidak|belum) berhasil|kedaluwarsa|kadaluarsa)\\b", I);
    private static final Pattern RETURNED = Pattern.compile("\\b(?:refund|pengembalian dana|dikembalikan)\\b", I);
    private static final Pattern DONE = Pattern.compile("\\b(?:berhasil|sukses|lunas|menerima|diterima|kami terima|terkirim|refund|pengembalian dana|dikembalikan|debit|debet|didebit|didebet|dikredit|pengeluaran|pemasukan|transaksi di|(?:uang|dana|transfer|transaksi) (?:masuk|keluar)|(?:kamu|telah|sudah|udah) (?:mem|di)?bayar(?:kan)?)\\b", I);

    private MizanText() {}

    /** Ada nominal Rp/IDR, atau nominal tanpa Rp di kalimat yang jelas transaksi ("Pembayaran QRIS ... sebesar 40.940"). */
    static boolean hasMoney(String s) {
        return MONEY.matcher(s).find() || !type(s).isEmpty() && amount(s) > 0;
    }

    static boolean isSecret(String s) {
        return SECRET.matcher(s).find();
    }

    /** Promo, tagihan yang belum dibayar, dan transaksi gagal bukan uang yang benar-benar bergerak. */
    static boolean isNoise(String s) {
        return PROMO.matcher(s).find() || FAILED.matcher(s).find();
    }

    /**
     * Tidak perlu masuk daftar usulan: transaksi gagal, promo, dan tagihan yang belum dibayar.
     * Transaksi sungguhan yang kebetulan menyebut promo ("Pembayaran berhasil, hemat Rp5.000") tetap diteruskan.
     */
    static boolean isNotTransaction(String s) {
        if (NOT_DONE.matcher(s).find()) return !RETURNED.matcher(s).find();
        return isNoise(s) && !DONE.matcher(s).find();
    }

    /** Aplikasi toko sering mengirim promo bernominal. Yang diteruskan hanya yang jelas transaksi. Daftarnya sama dengan SHOPS di notif-bank.js. */
    static boolean isShopNoise(String pkg, String s) {
        return isShop(pkg) && (isNoise(s) || type(s).isEmpty() && !ORDER.matcher(s).find());
    }

    private static boolean isShop(String pkg) {
        return "com.jagocoffee.jago".equals(pkg) || "com.watsons.id.android".equals(pkg);
    }

    /** Di aplikasi toko, "Pesanan diterima" bukan uang masuk: bawaannya pengeluaran kecuali pengembalian dana. */
    static String type(String pkg, String s) {
        String t = type(s);
        if (!isShop(pkg) || t.isEmpty() && TOPUP.matcher(s).find()) return t;
        return REFUND.matcher(s).find() ? INCOME : EXPENSE;
    }

    /** Seri dari nama file backup otomatis: "" untuk nama lama tanpa seri, null kalau bukan backup otomatis. */
    static String backupSeries(String name) {
        Matcher m = BACKUP.matcher(name);
        return m.matches() ? m.group(1) == null ? "" : m.group(1) : null;
    }

    static long moneyNum(String raw) {
        String s = raw.replaceAll("[.,]+$", "");
        int d = s.lastIndexOf('.'), c = s.lastIndexOf(','), count = 0, dec = -1;
        for (int i = 0; i < s.length(); i++) if (s.charAt(i) == '.' || s.charAt(i) == ',') count++;
        if (d >= 0 && c >= 0) dec = Math.max(d, c);
        else if (count == 1) {
            int i = Math.max(d, c);
            if (s.length() - i - 1 <= 2) dec = i;
        }
        String digits = (dec >= 0 ? s.substring(0, dec) : s).replaceAll("[.,]", "");
        return digits.isEmpty() || digits.length() > 15 ? 0 : Long.parseLong(digits);
    }

    /** "Rp1,5 jt" / "Rp50rb" */
    private static long moneyUnit(String raw, String unit) {
        if (unit == null) return moneyNum(raw);
        String s = raw.replaceAll("[.,]+$", "");
        s = s.matches("\\d{1,3}([.,]\\d{3})+") ? s.replaceAll("[.,]", "") : s.replace(',', '.');
        try {
            double v = Double.parseDouble(s) * (Character.toLowerCase(unit.charAt(0)) == 'j' ? 1e6 : 1e3);
            return v < 1e15 ? Math.round(v) : 0;
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    private static boolean isBalance(String before) {
        return BAL_BEFORE.matcher(before).find() && !BAL_USED.matcher(before).find();
    }

    /** Nominal transaksi, atau 0 kalau tidak ada / tidak pasti. Saldo akhir dan biaya admin tidak dihitung. */
    static long amount(String text) {
        String t = text.replaceAll("\\s+", " ");
        LinkedHashSet<Long> all = new LinkedHashSet<>(), strong = new LinkedHashSet<>(), fees = new LinkedHashSet<>();
        Matcher m = AMOUNT.matcher(t);
        while (m.find()) {
            long v = moneyUnit(m.group(1), m.group(2));
            if (v <= 0) continue;
            String before = t.substring(Math.max(0, m.start() - 36), m.start());
            if (isBalance(before)) continue;
            if (FEE_BEFORE.matcher(before).find()) {
                if (FEE_REAL.matcher(before).find()) fees.add(v);
                continue;
            }
            all.add(v);
            if (STRONG_BEFORE.matcher(before).find()) strong.add(v);
        }
        if (!MONEY.matcher(t).find()) {
            m = BARE.matcher(t);
            while (m.find()) {
                long v = moneyNum(m.group(1));
                String before = t.substring(Math.max(0, m.start() - 36), m.start(1));
                if (v <= 0 || isBalance(before) || FEE_BEFORE.matcher(before).find() || LEFTOVER.matcher(before).find()) continue;
                all.add(v);
                strong.add(v);
            }
        }
        // Biaya hanya jadi nominal kalau memang itu transaksinya: "Biaya admin Rp15.000 telah didebit".
        if (all.isEmpty() && FEE_PAID.matcher(t).find()) all.addAll(fees);
        if (all.size() == 1) return all.iterator().next();
        return strong.size() == 1 ? strong.iterator().next() : 0;
    }

    /** "income", "expense", atau "" kalau tidak jelas. */
    static String type(String text) {
        String t = AMOUNT.matcher(text).replaceAll(" ");
        t = BARE_WORD.matcher(t).replaceAll("$1 ");
        t = THANKS.matcher(CARD.matcher(t).replaceAll(" ")).replaceAll(" ").replaceAll("\\s+", " ").trim();
        if (BACK.matcher(t).find() || IN_SEND.matcher(t).find() && !SELF_SEND.matcher(t).find()) return INCOME;
        if (SENT.matcher(t).find()) return EXPENSE;
        int i = first(INC, t), e = first(EXP, t);
        String in = TOPUP.matcher(t).find() && !REFUND.matcher(t).find() ? "" : INCOME; // isi saldo = pindahan antar dompet
        if (RECEIVE.matcher(t).find() || i >= 0 && (e < 0 || i < e)) return in;
        if (e >= 0) return EXPENSE;
        return GROWN.matcher(t).find() ? in : "";
    }

    private static int first(Pattern p, String s) {
        Matcher m = p.matcher(s);
        return m.find() ? m.start() : -1;
    }

    /** Rp1.250.000 */
    static String rupiah(long n) {
        return (n < 0 ? "-Rp" : "Rp") + group(Math.abs(n));
    }

    private static String group(long n) {
        return String.format(Locale.US, "%,d", n).replace(',', '.');
    }

    /** Bentuk pendek seperti rpShort() di www/grafik.js: 950, 25 rb, 1,2 jt, 3,4 M. Dibulatkan ke bawah supaya tidak melebihi angka asli. */
    static String compact(long n) {
        long a = Math.abs(n);
        String s;
        if (a < 1000) s = String.valueOf(a);
        else if (a < 999500) s = unit(a, 1000, "rb", false);
        else if (a < 999500000L) s = unit(a, 1000000, "jt", a < 100000000L);
        else s = unit(a, 1000000000L, "M", a < 100000000000L);
        return n < 0 ? "-" + s : s;
    }

    private static String unit(long a, long u, String suffix, boolean decimal) {
        long step = decimal ? u / 10 : u, n = (a + step / 2) / step, whole = decimal ? n / 10 : n, tenth = decimal ? n % 10 : 0; // dibulatkan
        return group(whole) + (tenth > 0 ? "," + tenth : "") + "\u00A0" + suffix;
    }

    static List<String> nonEmpty(CharSequence... parts) {
        List<String> out = new ArrayList<>();
        for (CharSequence p : parts) if (p != null && p.length() > 0) out.add(p.toString());
        return out;
    }
}
