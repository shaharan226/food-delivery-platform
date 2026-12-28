# Architecture & Database Blueprint

## System architecture

```mermaid
flowchart LR
    C[Customer UI] -->|REST + JWT| API
    K[Kitchen UI] -->|REST + JWT| API
    R[Rider UI] -->|REST + JWT| API
    API[Express API\nRBAC, validation, rate limit, logging] --> DB[(PostgreSQL)]
    API --> RD[(Redis cache)]
    API <-->|Socket.io live order status| C
    API <-->|Socket.io| K
    API <-->|Socket.io| R
    PAY[Payment provider] -->|signed webhook| API
```

## API request flow

```mermaid
sequenceDiagram
    participant U as Client
    participant A as API
    participant D as PostgreSQL
    participant S as Socket.io
    U->>A: POST /api/orders (Bearer access token)
    A->>A: verify JWT, check role CUSTOMER, validate body
    A->>D: transaction: read prices, create order + items
    D-->>A: order
    A-->>U: 201 order
    U->>A: PATCH /api/orders/:id/status (kitchen/rider)
    A->>D: update status
    A->>S: emit order:status
    S-->>U: live update to customer, kitchen, rider
```

## Security boundaries

- Access token (15 min, header) and refresh token (7 days, httpOnly cookie, rotated on every use, stored hashed)
- RBAC: CUSTOMER, RESTAURANT, RIDER roles enforced by middleware
- Rate limiting: general 100/min, auth 20 per 15 min
- Payment webhook verified with HMAC SHA256 signature
- Prices always computed on the server

## Caching layer

Redis caches `restaurants:all` and `menu:<id>` for 60 seconds. If Redis is down the API falls back to PostgreSQL.

## ER diagram

```mermaid
erDiagram
    User ||--o{ Restaurant : owns
    User ||--o{ Order : places
    User ||--o{ Order : delivers
    User ||--o{ RefreshToken : has
    Restaurant ||--o{ MenuItem : has
    Restaurant ||--o{ Order : receives
    Order ||--o{ OrderItem : contains
    MenuItem ||--o{ OrderItem : referenced_by

    User { int id PK
           string email UK
           string passwordHash
           string name
           enum role }
    RefreshToken { int id PK
                   string tokenHash UK
                   int userId FK
                   datetime expiresAt
                   bool revoked }
    Restaurant { int id PK
                 string name
                 string address
                 int ownerId FK }
    MenuItem { int id PK
               string name
               decimal price
               bool available
               int restaurantId FK }
    Order { int id PK
            enum status
            decimal totalPrice
            bool paymentPaid
            int customerId FK
            int restaurantId FK
            int riderId FK }
    OrderItem { int id PK
                int orderId FK
                int menuItemId FK
                int quantity
                decimal unitPrice }
```

## Indexes

- `MenuItem(restaurantId, available)`
- `Order(restaurantId, status)`, `Order(customerId, createdAt)`, `Order(riderId, status)`
- `RefreshToken(userId)`, `OrderItem(orderId)`, `Restaurant(ownerId)`

## WebSocket events

| Event | Direction | Payload |
|---|---|---|
| `order:status` | server to customer, kitchen, rider | `{ orderId, status }` |
| `order:ready` | server to riders | `{ orderId, status }` |

## Redis keys

`restaurants:all`, `menu:<restaurantId>` (TTL 60s)