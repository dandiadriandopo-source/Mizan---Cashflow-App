package com.dompetku.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;

/** Robolectric hanya dipakai supaya org.json bisa membaca berkas contoh. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 35)
public class MizanTextTest {

    @Test
    public void amountsWithoutRpAreReadOnlyWhenClear() {
        String qris = "Pembayaran QRIS berhasil. Pembayaran QRIS untuk PT Tokopedia sebesar 40.940 telah berhasil.";
        assertTrue(MizanText.hasMoney(qris));
        assertEquals(40940, MizanText.amount(qris));
        assertEquals("expense", MizanText.type(qris));
        assertEquals(1500000, MizanText.amount("Transfer masuk sebesar 1.500.000,00 dari BUDI"));
        assertEquals(50000, MizanText.amount("Pembayaran sebesar Rp50.000, bonus senilai 10.000"));
        String[] no = {
            "Pembayaran berhasil. No. ref 123.456.789",
            "Kamu menerima 5.000 koin",
            "Sisa saldo sebesar 2.350.000",
            "Pembayaran berhasil, biaya admin sebesar 2.500",
            "Pembayaran tagihan nomor 40940 berhasil",
            "Pembayaran sebesar 10.000 USD",
            "Cuaca hari ini sebesar 30.000",
        };
        for (String s : no) assertFalse(s, MizanText.hasMoney(s));
        assertTrue(MizanText.isSecret("Kode OTP 123456 untuk pembayaran sebesar 40.940"));
    }

    @Test
    public void shopPromosAreDroppedButPurchasesAreKept() {
        String jago = "com.jagocoffee.jago", watsons = "com.watsons.id.android";
        assertTrue(MizanText.isShopNoise(watsons, "Diskon spesial. Belanja mulai Rp50.000"));
        assertTrue(MizanText.isShopNoise(jago, "Pagi! Kopi susu cuma Rp10.000 hari ini"));
        assertFalse(MizanText.isShopNoise(jago, "Pembayaran berhasil. Total Rp18.000"));
        assertFalse(MizanText.isShopNoise(watsons, "Pesanan kamu diterima. Total Rp120.000"));
        assertFalse(MizanText.isShopNoise("com.bca", "Promo Rp10.000"));
    }

    @Test
    public void shopOrdersAreExpenses() {
        assertEquals("expense", MizanText.type("com.watsons.id.android", "Pesanan kamu diterima. Total Rp120.000"));
        assertEquals("income", MizanText.type("com.watsons.id.android", "Pengembalian dana Rp120.000 berhasil"));
        assertEquals("income", MizanText.type("com.bca", "Transfer diterima Rp120.000"));
    }

    @Test
    public void backupFilesAreGroupedBySeries() {
        assertEquals("", MizanText.backupSeries("mizan-auto-2026-12-23.json"));
        assertEquals("mjx3k2ab", MizanText.backupSeries("mizan-auto-2026-12-23-mjx3k2ab.json"));
        assertEquals(null, MizanText.backupSeries("mizan-backup-2026-12-23.json"));
        assertEquals(null, MizanText.backupSeries("mizan-auto-2026-12-23 (1).json"));
    }

    @Test
    public void secretsAreDropped() {
        String[] secrets = {
            "OTP Anda 123456 untuk transaksi Rp50.000",
            "Kode verifikasi: 889120. Transaksi Rp1.000.000",
            "JANGAN BERIKAN kode ini ke siapa pun. Rp200.000",
            "Jangan pernah bagikan kode 445566, pembayaran Rp75.000",
            "Jangan dibagikan! 7788 transfer Rp10.000",
            "Kode Anda 482910 untuk pembayaran IDR 25.000",
            "Kode: 4821 pembayaran Rp25.000",
            "Your verification code is 9921, payment IDR 100.000",
            "Your code is 992134 payment Rp1.000",
            "Never share this code. Rp5.000",
            "Masukkan PIN untuk transfer Rp500.000",
            "m-PIN Anda dipakai untuk Rp500.000",
            "Token transaksi 12345678 sebesar Rp300.000",
            "Token: 1234 5678 9012 3456 7890 Pembelian PLN Rp50.000",
            "Kode akses BCA 112233 Rp10.000",
            "Masukkan CVV kartu untuk Rp99.000",
            "Rahasiakan nomor 8812 Rp50.000",
        };
        for (String s : secrets) assertTrue(s, MizanText.isSecret(s));
    }

    @Test
    public void ordinaryTransactionsAreKept() {
        String[] ok = {
            "Transfer Masuk. Anda menerima Rp500.000 dari BUDI",
            "Pembayaran Rp25.000 ke KOPI KENANGAN berhasil",
            "Pembelian token listrik Rp50.000 berhasil",
            "Pembelian Token PLN Rp102.500 berhasil",
            "Transfer Rp600.000 berhasil. No. Ref 1234567890",
        };
        for (String s : ok) {
            assertFalse(s, MizanText.isSecret(s));
            assertFalse(s, MizanText.isNoise(s));
            assertTrue(s, MizanText.hasMoney(s));
        }
        assertFalse(MizanText.hasMoney("Sharp 500 unit"));
    }

    @Test
    public void amountIgnoresBalanceAndFees() {
        assertEquals(500000, MizanText.amount("Transfer masuk Rp500.000 dari BUDI. Saldo Anda Rp2.350.000"));
        assertEquals(600000, MizanText.amount("Transfer saldo senilai Rp600.000 berhasil"));
        assertEquals(50000, MizanText.amount("Pembayaran Rp50.000, biaya admin Rp2.500"));
        assertEquals(600000, MizanText.amount("Transfer IDR 600,000.00 ke 1234567890"));
        assertEquals(0, MizanText.amount("Dua barang Rp10.000 dan Rp20.000"));
        assertEquals(0, MizanText.amount("Saldo Anda Rp2.350.000"));
        assertEquals(0, MizanText.amount("Rp99999999999999999999"));
    }

    @Test
    public void typeFollowsMoneyDirection() {
        assertEquals(MizanText.INCOME, MizanText.type("Transfer Masuk. Anda menerima Rp500.000"));
        assertEquals(MizanText.INCOME, MizanText.type("Uang masuk Rp20.000"));
        assertEquals(MizanText.EXPENSE, MizanText.type("Pembayaran berhasil. Terima kasih"));
        assertEquals(MizanText.EXPENSE, MizanText.type("Transfer ke SITI Rp20.000 berhasil"));
        assertEquals("", MizanText.type("Halo, cek aplikasi kamu"));
    }

    @Test
    public void promosAndUnpaidBillsAreNoise() {
        assertTrue(MizanText.isNoise("Promo! Bayar pakai QRIS diskon Rp20.000"));
        assertTrue(MizanText.isNoise("Cashback hingga Rp50.000 menanti"));
        assertTrue(MizanText.isNoise("Pembayaran Rp50.000 gagal"));
        assertTrue(MizanText.isNoise("Tagihan kamu Rp150.000 jatuh tempo besok"));
    }

    @Test
    public void formatting() {
        assertEquals("Rp1.250.000", MizanText.rupiah(1250000));
        assertEquals("-Rp500", MizanText.rupiah(-500));
        assertEquals("0", MizanText.compact(0));
        assertEquals("950", MizanText.compact(950));
        assertEquals("2\u00A0rb", MizanText.compact(1500));
        assertEquals("26\u00A0rb", MizanText.compact(25900));
        assertEquals("1\u00A0jt", MizanText.compact(999999));
        assertEquals("1,3\u00A0jt", MizanText.compact(1250000));
        assertEquals("7,5\u00A0jt", MizanText.compact(7500000));
        assertEquals("121\u00A0jt", MizanText.compact(120900000));
        assertEquals("3,5\u00A0M", MizanText.compact(3450000000L));
    }

    /** Contoh yang sama dipakai test/logika.test.js, supaya aturan di JS dan Java tidak berbeda diam-diam. */
    @Test
    public void sampleNotificationsMatchTheJsParser() throws Exception {
        String json = new String(Files.readAllBytes(Paths.get("../../test/notif-contoh.json")), StandardCharsets.UTF_8);
        JSONArray all = new JSONArray(json);
        assertTrue(all.length() > 50);
        for (int i = 0; i < all.length(); i++) {
            JSONObject o = all.getJSONObject(i);
            String s = o.getString("title") + ". " + o.getString("text"), want = o.getString("type");
            assertEquals(s, "secret".equals(want), MizanText.isSecret(s));
            if ("secret".equals(want)) continue;
            assertEquals(s, "skip".equals(want), !MizanText.hasMoney(s) || MizanText.isNotTransaction(s));
            if ("skip".equals(want)) continue;
            assertEquals(s, "topup".equals(want) ? "" : want, MizanText.type(o.getString("pkg"), s));
            assertEquals(s, o.getLong("amt"), MizanText.amount(s));
        }
    }
}
