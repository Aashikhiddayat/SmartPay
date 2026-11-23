package com.smartbank.events;

public interface EventListener<T extends ApplicationEvent> {
    void onEvent(T event);
}
