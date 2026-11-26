package com.smartbank.threads;

import com.smartbank.events.TransactionEvent;
import com.smartbank.events.TransactionListener;
import java.io.FileWriter;
import java.io.IOException;
import java.io.PrintWriter;

// Concept 2.4: Threading (Async background worker)
// Concept 2.5: File Handling (Writes logs to file)
// Concept 2.7: Event Handling (Implements TransactionListener to handle events)
public class AuditLoggerThread implements TransactionListener {
    private static final String LOG_FILE = "transaction_audit.log";

    @Override
    public void onTransactionOccurred(TransactionEvent event) {
        // Concept 2.4: Spawn a background thread to log event asynchronously
        Thread logWorker = new Thread(new Runnable() {
            @Override
            public void run() {
                writeLogToFile(event);
            }
        });
        logWorker.start();
    }

    // Concept 2.5: File Handling (Writing with FileWriter and PrintWriter)
    private synchronized void writeLogToFile(TransactionEvent event) {
        try (FileWriter fw = new FileWriter(LOG_FILE, true);
             PrintWriter pw = new PrintWriter(fw)) {
            String record = String.format("[AUDIT EVENT] Acc: %s | Type: %s | Amount: %.2f | Details: %s",
                    event.getAccountNumber(), event.getType(), event.getAmount(), event.getDetails());
            pw.println(record);
            System.out.println("[File Logged]: " + record);
        } catch (IOException e) {
            System.err.println("Failed to write to audit log file: " + e.getMessage());
        }
    }
}
