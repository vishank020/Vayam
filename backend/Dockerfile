FROM maven:3.9-eclipse-temurin-21 AS builder
WORKDIR /app
COPY mvnw pom.xml ./
COPY .mvn .mvn
# A checkout made before .gitattributes may still carry CRLF line endings (H-03).
RUN sed -i 's/\r$//' mvnw && chmod +x mvnw
RUN ./mvnw dependency:go-offline -B || true
COPY src src
RUN ./mvnw package -DskipTests -B -o || ./mvnw package -DskipTests -B

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN addgroup -S app && adduser -S app -G app
COPY --from=builder /app/target/*.jar app.jar
USER app
EXPOSE 8080
CMD ["java", "-jar", "app.jar"]
