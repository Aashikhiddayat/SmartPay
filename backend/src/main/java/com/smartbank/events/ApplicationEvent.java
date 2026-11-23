package com.smartbank.events;

import java.time.Instant;

public interface ApplicationEvent {
    Instant occurredAt();
}
