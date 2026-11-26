package com.smartbank.events;

import java.util.EventListener;

// Concept 2.7: Event Handling
// Custom Listener Interface for handling transaction events
public interface TransactionListener extends EventListener {
    void onTransactionOccurred(TransactionEvent event);
}
