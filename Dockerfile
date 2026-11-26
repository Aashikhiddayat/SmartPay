FROM eclipse-temurin:17-jdk-alpine
WORKDIR /app

# Copy everything into container
COPY . .

# Compile backend Java files
RUN mkdir -p backend/bin && javac -d backend/bin $(find backend -name "*.java")

# Default environment port
ENV PORT=8080
EXPOSE 8080

# Start Java Server from project root
CMD ["java", "-cp", "backend/bin", "com.smartbank.server.SimpleBankHttpServer"]
