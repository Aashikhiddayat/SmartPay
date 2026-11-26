FROM eclipse-temurin:17-jdk-alpine
WORKDIR /app

# Copy all source files
COPY . .

# Compile all Java files into bin directory
RUN mkdir -p bin && javac -d bin $(find . -name "*.java")

# Default environment port
ENV PORT=8080
EXPOSE 8080

# Start Java Server
CMD ["java", "-cp", "bin", "com.smartbank.server.SimpleBankHttpServer"]
