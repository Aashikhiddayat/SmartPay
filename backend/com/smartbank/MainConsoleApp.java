package com.smartbank;

import com.smartbank.models.Account;
import com.smartbank.models.Transaction;
import com.smartbank.service.BankService;

import java.util.Scanner;

// Concept 2.1 - 2.7 Demonstration Console Application
// Perfect for student submission demonstration and offline CLI testing
public class MainConsoleApp {
    public static void main(String[] args) {
        BankService bankService = new BankService();
        Scanner scanner = new Scanner(System.in);

        System.out.println("=====================================================");
        System.out.println(" Welcome to Smart Banking & Account Management System");
        System.out.println(" Developed with Core OOPS Concepts");
        System.out.println("=====================================================");

        boolean exit = false;
        while (!exit) {
            System.out.println("\n--- MAIN MENU ---");
            System.out.println("1. View All Accounts & Balances");
            System.out.println("2. Deposit Money");
            System.out.println("3. Withdraw Money (Polymorphism & Exceptions)");
            System.out.println("4. Transfer Funds");
            System.out.println("5. View Transaction History");
            System.out.println("6. Create New Account");
            System.out.println("7. Exit");
            System.out.print("Enter choice (1-7): ");

            String choice = scanner.nextLine().trim();
            switch (choice) {
                case "1":
                    System.out.println("\n--- All Customer Accounts ---");
                    for (Account acc : bankService.getAllAccounts()) {
                        System.out.printf("Acc No: %-10s | Type: %-14s | Name: %-15s | Balance: Rs. %.2f%n",
                                acc.getAccountNumber(), acc.getAccountType(), acc.getCustomerName(), acc.getBalance());
                    }
                    break;

                case "2":
                    System.out.print("Enter Account Number: ");
                    String depAcc = scanner.nextLine().trim();
                    System.out.print("Enter Deposit Amount: Rs. ");
                    try {
                        double amt = Double.parseDouble(scanner.nextLine().trim());
                        bankService.deposit(depAcc, amt);
                        System.out.println("Deposit successful! New Balance: Rs. " + bankService.getAccount(depAcc).getBalance());
                    } catch (Exception e) {
                        System.out.println("[Error]: " + e.getMessage());
                    }
                    break;

                case "3":
                    System.out.print("Enter Account Number: ");
                    String withAcc = scanner.nextLine().trim();
                    System.out.print("Enter Withdrawal Amount: Rs. ");
                    try {
                        double amt = Double.parseDouble(scanner.nextLine().trim());
                        bankService.withdraw(withAcc, amt);
                        System.out.println("Withdrawal successful! New Balance: Rs. " + bankService.getAccount(withAcc).getBalance());
                    } catch (Exception e) {
                        System.out.println("[Error/Exception Handled]: " + e.getMessage());
                    }
                    break;

                case "4":
                    System.out.print("Enter Sender Account Number: ");
                    String fromAcc = scanner.nextLine().trim();
                    System.out.print("Enter Receiver Account Number: ");
                    String toAcc = scanner.nextLine().trim();
                    System.out.print("Enter Amount to Transfer: Rs. ");
                    try {
                        double amt = Double.parseDouble(scanner.nextLine().trim());
                        bankService.transfer(fromAcc, toAcc, amt);
                        System.out.println("Transfer successful!");
                    } catch (Exception e) {
                        System.out.println("[Error/Exception Handled]: " + e.getMessage());
                    }
                    break;

                case "5":
                    System.out.print("Enter Account Number: ");
                    String histAcc = scanner.nextLine().trim();
                    try {
                        Account acc = bankService.getAccount(histAcc);
                        System.out.println("\nTransaction History for " + acc.getAccountNumber() + " (" + acc.getCustomerName() + "):");
                        for (Transaction t : acc.getTransactions()) {
                            System.out.println(" - " + t);
                        }
                    } catch (Exception e) {
                        System.out.println("[Error]: " + e.getMessage());
                    }
                    break;

                case "6":
                    System.out.print("Enter Account Type (SAVINGS / CURRENT / FIXED_DEPOSIT): ");
                    String type = scanner.nextLine().trim().toUpperCase();
                    System.out.print("Enter New Account Number (e.g. SB-1002): ");
                    String newAccNo = scanner.nextLine().trim();
                    System.out.print("Enter Customer Name: ");
                    String custName = scanner.nextLine().trim();
                    System.out.print("Set 4-Digit Security PIN: ");
                    String pin = scanner.nextLine().trim();
                    System.out.print("Enter Initial Deposit: Rs. ");
                    try {
                        double initBal = Double.parseDouble(scanner.nextLine().trim());
                        int tenure = 0;
                        if ("FIXED_DEPOSIT".equalsIgnoreCase(type)) {
                            System.out.print("Enter Tenure in Months (e.g. 12, 24): ");
                            tenure = Integer.parseInt(scanner.nextLine().trim());
                        }
                        bankService.createAccount(type, newAccNo, custName, pin, initBal, tenure);
                        System.out.println("Account created successfully!");
                    } catch (Exception e) {
                        System.out.println("[Error]: " + e.getMessage());
                    }
                    break;

                case "7":
                    exit = true;
                    System.out.println("Thank you for using Smart Banking System. Goodbye!");
                    break;

                default:
                    System.out.println("Invalid option. Please enter 1-7.");
            }
        }
        scanner.close();
        System.exit(0);
    }
}
