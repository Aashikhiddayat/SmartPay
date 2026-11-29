package com.smartbank.storage;

import com.smartbank.models.Account;
import com.smartbank.models.SavingsAccount;
import com.smartbank.models.CurrentAccount;
import com.smartbank.models.FixedDepositAccount;
import com.smartbank.models.Transaction;

import java.io.*;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

// Concept 2.5: File Handling (Reading and Writing plain text database / files)
// Concept 2.6: Collections (Map and List)
public class BankFileManager {
    private static final String DATA_FILE = "bank_data.txt";

    // Concept 2.5: File Handling (Save accounts and balances to text file)
    public static synchronized void saveAccountsToFile(Map<String, Account> accounts) {
        try (BufferedWriter bw = new BufferedWriter(new FileWriter(DATA_FILE))) {
            for (Account acc : accounts.values()) {
                // Format: ACC_TYPE,accNo,name,pin,balance,extraParam
                if (acc instanceof SavingsAccount) {
                    bw.write(String.format(java.util.Locale.US, "SAVINGS,%s,%s,%s,%.2f%n",
                            acc.getAccountNumber(), acc.getCustomerName(), acc.getPin(), acc.getBalance()));
                } else if (acc instanceof CurrentAccount) {
                    bw.write(String.format(java.util.Locale.US, "CURRENT,%s,%s,%s,%.2f%n",
                            acc.getAccountNumber(), acc.getCustomerName(), acc.getPin(), acc.getBalance()));
                } else if (acc instanceof FixedDepositAccount) {
                    FixedDepositAccount fd = (FixedDepositAccount) acc;
                    bw.write(String.format(java.util.Locale.US, "FIXED_DEPOSIT,%s,%s,%s,%.2f,%d,%b%n",
                            acc.getAccountNumber(), acc.getCustomerName(), acc.getPin(), acc.getBalance(),
                            fd.getTenureMonths(), fd.isMatured()));
                }
            }
        } catch (IOException e) {
            System.err.println("Error saving bank data to file: " + e.getMessage());
        }
    }

    // Concept 2.5: File Handling (Load accounts from text file using BufferedReader)
    public static Map<String, Account> loadAccountsFromFile() {
        Map<String, Account> accounts = new HashMap<>();
        File file = new File(DATA_FILE);
        if (!file.exists()) {
            return accounts;
        }

        try (BufferedReader br = new BufferedReader(new FileReader(file))) {
            String line;
            while ((line = br.readLine()) != null) {
                line = line.trim();
                if (line.isEmpty()) continue;
                String[] parts = line.split(",");
                String type = parts[0];
                String accNo = parts[1];
                String name = parts[2];
                String pin = parts.length > 4 ? parts[3] : "1234";
                double balance = Double.parseDouble(parts.length > 4 ? parts[4] : parts[3]);

                if ("SAVINGS".equalsIgnoreCase(type)) {
                    accounts.put(accNo, new SavingsAccount(accNo, name, pin, balance));
                } else if ("CURRENT".equalsIgnoreCase(type)) {
                    accounts.put(accNo, new CurrentAccount(accNo, name, pin, balance));
                } else if ("FIXED_DEPOSIT".equalsIgnoreCase(type)) {
                    int tenure = parts.length > 5 ? Integer.parseInt(parts[5]) : 12;
                    boolean matured = parts.length > 6 && Boolean.parseBoolean(parts[6]);
                    FixedDepositAccount fd = new FixedDepositAccount(accNo, name, pin, balance, tenure);
                    fd.setMatured(matured);
                    accounts.put(accNo, fd);
                }
            }
        } catch (IOException | NumberFormatException e) {
            System.err.println("Error reading bank data from file: " + e.getMessage());
        }
        return accounts;
    }
}
