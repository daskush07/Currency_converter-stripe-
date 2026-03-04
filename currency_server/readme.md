# 🧠 NestJS Backend — Complete Line-by-Line Walkthrough

This document explains **every single file, every decorator, every line** of your backend so you truly understand what's happening and why.

---

## 📁 Project Structure (Big Picture)

```
currency_server/src/
├── main.ts                          ← 🚀 Entry point (starts the server)
├── app.module.ts                    ← 🏗️ Root module (connects everything)
├── entities/
│   ├── user.entity.ts               ← 👤 User table definition
│   └── subscription.entity.ts       ← 💎 Subscription table definition
└── auth/
    ├── auth.module.ts               ← 📦 Auth feature module
    ├── auth.controller.ts           ← 🎯 Routes (what URLs exist)
    ├── auth.service.ts              ← ⚙️ Business logic (what actually happens)
    ├── jwt.strategy.ts              ← 🔑 How JWT tokens are verified
    ├── jwt-auth.guard.ts            ← 🛡️ Lock for protected routes
    └── dto/
        ├── signup.dto.ts            ← 📋 Signup validation rules
        ├── login.dto.ts             ← 📋 Login validation rules
        └── subscribe.dto.ts         ← 📋 Subscribe validation rules
```

### How NestJS apps are organized (mental model):

```mermaid
graph TD
    A["main.ts<br/>(starts the app)"] --> B["AppModule<br/>(root module)"]
    B --> C["AuthModule<br/>(feature module)"]
    C --> D["AuthController<br/>(routes/URLs)"]
    C --> E["AuthService<br/>(business logic)"]
    C --> F["JwtStrategy<br/>(token verification)"]
    D -->|"calls"| E
    E -->|"reads/writes"| G["Database<br/>(PostgreSQL)"]
    F -->|"protects"| D
```

> [!TIP]
> Think of NestJS like a restaurant:
> - **Controller** = the waiter (takes your order / request)
> - **Service** = the chef (actually does the cooking / logic)
> - **Entity** = the recipe (describes what data looks like)
> - **DTO** = the order form (validates what the customer sends)
> - **Guard** = the bouncer (checks if you're allowed inside)
> - **Module** = the kitchen section (groups related things together)

---

## 1. 🚀 main.ts — The Entry Point

This is the **first file that runs** when you start the server.

```typescript
import { NestFactory } from '@nestjs/core';
```
**What:** Imports `NestFactory` — the factory that creates a NestJS application.
**Why:** You need this to boot up the entire server. Think of it as the "engine starter".

```typescript
import { ValidationPipe } from '@nestjs/common';
```
**What:** Imports `ValidationPipe` — a built-in pipe that validates incoming data.
**Why:** When someone sends `{ plan: "invalid" }`, the pipe auto-rejects it based on your DTO rules. Without this, your DTOs would be useless decorations.

```typescript
import { AppModule } from './app.module.js';
```
**What:** Imports the root module.
**Why:** `AppModule` is the "master blueprint" that tells NestJS what features exist.

```typescript
async function bootstrap() {
  const app = await NestFactory.create(AppModule);
```
**What:** Creates the NestJS application from the root module.
**Why:** This one line does EVERYTHING — it reads `AppModule`, finds all the modules inside it, creates all the controllers, services, connects to the database, etc.

```typescript
  app.setGlobalPrefix('api');
```
**What:** Adds `/api` before every route.
**Why:** Without this, your routes would be `/auth/login`. With this, they become `/api/auth/login`. This is a common convention to separate API routes from frontend routes.

```typescript
  app.enableCors({
    origin: ['http://localhost:5173', 'http://localhost:5174'],
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    credentials: true,
  });
```
**What:** Enables CORS (Cross-Origin Resource Sharing).
**Why:** Your frontend runs on `localhost:5173` (Vite) but your backend runs on `localhost:3000`. By default, browsers **block** requests between different origins (ports). CORS tells the browser: "It's okay, allow requests from these frontends."

- `origin` — which frontends are allowed to call your API
- `methods` — which HTTP methods are allowed
- `credentials: true` — allows cookies and auth headers to be sent

```typescript
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
```
**What:** Sets up automatic request validation globally.
**Why:** This is what makes your DTOs actually work. Without this, `@IsEmail()` and `@IsNotEmpty()` in your DTOs would do nothing.

- `whitelist: true` → **strips** any extra fields not in the DTO. If someone sends `{ email, password, hackField }`, `hackField` gets removed.
- `forbidNonWhitelisted: true` → **throws an error** if extra fields are sent (even stricter than whitelist).
- `transform: true` → auto-converts types. E.g., if your DTO says `id: number` and the request sends `"5"` as string, it converts to `5` as number.

```typescript
  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  console.log(`Currency Server running on http://localhost:${port}/api`);
}
bootstrap();
```
**What:** Reads the port from environment variables (or defaults to 3000), starts listening, and logs it.
**Why:** `bootstrap()` at the bottom actually calls the function. It's the "press the start button" moment.

---

## 2. 🏗️ app.module.ts — The Root Module

This is the **master blueprint** that wires everything together.

```typescript
import { Module } from '@nestjs/common';
```
**What:** The `@Module()` decorator — tells NestJS "this class defines a module".

```typescript
import { ConfigModule, ConfigService } from '@nestjs/config';
```
**What:**
- `ConfigModule` → reads your `.env` file and makes values available everywhere
- `ConfigService` → the service you use to actually GET those values (like `config.get('DB_HOST')`)

```typescript
import { TypeOrmModule } from '@nestjs/typeorm';
```
**What:** The module that connects NestJS to your PostgreSQL database using TypeORM.

```typescript
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
```
**What:** Loads `.env` file and makes it available in **every module** (not just this one).
**Why:** `isGlobal: true` means you don't need to import `ConfigModule` in every feature module. Any service anywhere can inject `ConfigService`.

```typescript
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
```
**What:** Connects to PostgreSQL, but waits for config values first (`Async`).
**Why:** The database credentials come from `.env` file. We need `ConfigService` to read them, so we use `forRootAsync` instead of `forRoot` — "configure this, but wait for the config values first".

- `imports: [ConfigModule]` — makes ConfigModule available inside this factory
- `inject: [ConfigService]` — injects ConfigService into the factory function
- `useFactory` — a function that returns the configuration. NestJS calls this function and passes the injected services.

```typescript
        type: 'postgres' as const,
        host: config.get<string>('DB_HOST', 'localhost'),
        port: config.get<number>('DB_PORT', 5432),
        username: config.get<string>('DB_USERNAME', 'postgres'),
        password: config.get<string>('DB_PASSWORD', 'postgres'),
        database: config.get<string>('DB_NAME', 'currency_app'),
```
**What:** Database connection details, read from `.env` with fallback defaults.
**Why:** `config.get<string>('DB_HOST', 'localhost')` means: "Read `DB_HOST` from `.env`. If it doesn't exist, use `'localhost'`."

```typescript
        entities: [User, Subscription],
        synchronize: false,
```
**What:**
- `entities` — tells TypeORM which database tables to manage. Each entity class = one table.
- `synchronize: false` — TypeORM will NOT auto-create/modify tables. You manage the schema manually (via SQL or migrations).

> [!CAUTION]
> `synchronize: true` would auto-create/alter tables to match your entities. Convenient for development but **dangerous in production** — it could accidentally delete data or drop columns!

```typescript
    AuthModule,
```
**What:** Imports the Auth feature module.
**Why:** This tells NestJS: "Include everything from AuthModule (its controllers, services, etc.) in this app."

---

## 3. 👤 user.entity.ts — User Table Definition

An **Entity** is a TypeScript class that maps to a database table. Each property = one column.

```typescript
import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
} from 'typeorm';
```
**What:** TypeORM decorators for defining table structure.

```typescript
@Entity('users')
export class User {
```
**What:** `@Entity('users')` tells TypeORM: "This class maps to the `users` table in PostgreSQL."
**Why:** The string `'users'` is the actual table name in the database. If you don't pass a name, TypeORM uses the class name in lowercase (i.e., `user`).

```typescript
    @PrimaryGeneratedColumn()
    id: number;
```
**What:** `id` column → auto-incrementing primary key (1, 2, 3, …).
**Why:** Every table needs a unique identifier. `PrimaryGeneratedColumn()` means PostgreSQL creates and increments it automatically.

```typescript
    @Column({ length: 100 })
    name: string;
```
**What:** `name` column → VARCHAR(100).
**Why:** `length: 100` limits the name to 100 characters. This maps to `VARCHAR(100)` in PostgreSQL.

```typescript
    @Column({ length: 255, unique: true })
    email: string;
```
**What:** `email` column → VARCHAR(255), must be unique.
**Why:** `unique: true` means no two users can have the same email. PostgreSQL enforces this at the database level — even if your code has a bug, the DB won't allow duplicates.

```typescript
    @Column({ length: 255 })
    password: string;
```
**What:** `password` column → stores the **hashed** password (not plain text!).

```typescript
    @CreateDateColumn({ name: 'created_at' })
    createdAt: Date;
```
**What:** Auto-set to the current timestamp when a row is **inserted**.
**Why:** `{ name: 'created_at' }` maps the TypeScript property `createdAt` (camelCase) to the database column `created_at` (snake_case). TypeORM handles this mapping automatically.

```typescript
    @UpdateDateColumn({ name: 'updated_at' })
    updatedAt: Date;
```
**What:** Auto-updated to the current timestamp whenever the row is **modified**.

---

## 4. 💎 subscription.entity.ts — Subscription Table Definition

```typescript
@Entity('subscriptions')
export class Subscription {
```
**What:** Maps to the `subscriptions` table you created in PostgreSQL.

```typescript
    @PrimaryGeneratedColumn()
    id: number;
```
**What:** Auto-incrementing ID, same as User.

```typescript
    @Column({ name: 'user_id' })
    userId: number;
```
**What:** Stores the raw foreign key value (the user's ID number).
**Why:** This gives you direct access to the user's ID without loading the entire User object. `name: 'user_id'` maps `userId` (TypeScript) → `user_id` (database column).

```typescript
    @ManyToOne(() => User, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'user_id' })
    user: User;
```
**What:** Defines the **relationship** between Subscription and User.
**Why three parts?**

1. `@ManyToOne(() => User)` → "Many subscriptions can belong to one user". The arrow function `() => User` is used to avoid circular dependency issues.
2. `{ onDelete: 'CASCADE' }` → if a User is deleted, their subscriptions are automatically deleted too.
3. `@JoinColumn({ name: 'user_id' })` → tells TypeORM which column holds the foreign key.

```typescript
    @Column({ length: 20 })
    plan: string;
```
**What:** `'monthly'` or `'yearly'`.

```typescript
    @Column({ name: 'is_active', default: true })
    isActive: boolean;
```
**What:** Whether this subscription is currently active. Defaults to `true` when created.

```typescript
    @Column({ name: 'started_at', type: 'timestamp', default: () => 'NOW()' })
    startedAt: Date;
```
**What:** When the subscription started. Defaults to the current time.
**Why:** `default: () => 'NOW()'` — the arrow function returns SQL code! This tells PostgreSQL to use its `NOW()` function as the default. If we wrote `default: new Date()`, it would use the server start time for ALL rows (wrong!).

```typescript
    @Column({ name: 'expires_at', type: 'timestamp' })
    expiresAt: Date;
```
**What:** When the subscription expires. No default — we calculate this in the service.

---

## 5. 📋 DTOs — Data Transfer Objects

DTOs define **what shape the request body must have** and **validate it automatically**.

### signup.dto.ts

```typescript
import { IsEmail, IsNotEmpty, IsString, MinLength } from 'class-validator';
```
**What:** Validation decorators from the `class-validator` library.

```typescript
export class SignupDto {
    @IsString()        // Must be a string (not number, boolean, etc.)
    @IsNotEmpty()      // Cannot be "" or null or undefined
    name: string;

    @IsEmail()         // Must be a valid email format (e.g., "a@b.com")
    @IsNotEmpty()      // Cannot be empty
    email: string;

    @IsString()
    @MinLength(6)      // Must be at least 6 characters long
    password: string;
}
```
**How it works:** When the frontend sends `POST /api/auth/signup` with a body, NestJS:
1. Creates an instance of `SignupDto` from the body
2. Runs all the decorators to validate
3. If ANY validation fails → auto-returns a `400 Bad Request` with error details
4. If all pass → the controller method receives a clean, validated DTO

**Example of auto-rejection:**
```json
// Request body:
{ "name": "", "email": "not-an-email", "password": "123" }

// Auto response (400 Bad Request):
{
  "statusCode": 400,
  "message": [
    "name should not be empty",
    "email must be an email",
    "password must be longer than or equal to 6 characters"
  ]
}
```

### login.dto.ts

Same idea, but without `name` (you don't need a name to log in).

### subscribe.dto.ts

```typescript
import { IsIn, IsNotEmpty } from 'class-validator';

export class SubscribeDto {
    @IsNotEmpty()
    @IsIn(['monthly', 'yearly'])   // Must be exactly "monthly" or "yearly"
    plan: string;
}
```
**What:** `@IsIn(['monthly', 'yearly'])` — the value must be one of these two options. Anything else gets rejected.

---

## 6. 📦 auth.module.ts — Feature Module

This groups all auth-related things together.

```typescript
@Module({
    imports: [
        TypeOrmModule.forFeature([User, Subscription]),
```
**What:** Registers `User` and `Subscription` repositories for **this module**.
**Why:** `forFeature()` is different from `forRoot()`:
- `forRoot()` (in AppModule) → sets up the database CONNECTION (once)
- `forFeature()` (in feature modules) → registers specific TABLES so their repositories become injectable

After this line, you can write `@InjectRepository(User)` in any service within this module.

```typescript
        PassportModule.register({ defaultStrategy: 'jwt' }),
```
**What:** Registers Passport.js with JWT as the default strategy.
**Why:** Passport is a popular authentication library. This tells it: "When I say 'authenticate', use JWT tokens by default."

```typescript
        JwtModule.registerAsync({
            imports: [ConfigModule],
            inject: [ConfigService],
            useFactory: (config: ConfigService) => {
                return {
                    secret: config.get('JWT_SECRET') || 'fallback_secret',
                    signOptions: {
                        expiresIn: config.get('JWT_EXPIRES_IN') || '7d',
                    },
                } as any;
            },
        }),
```
**What:** Configures JWT token generation.
**Why:**
- `secret` → the secret key used to sign/verify tokens. Like a password for your tokens. Read from `.env`.
- `expiresIn: '7d'` → tokens expire after 7 days. After that, the user must log in again.
- `registerAsync` → same pattern as TypeORM — wait for config values before initializing.

```typescript
    controllers: [AuthController],
```
**What:** Registers the auth controller.
**Why:** Controllers handle HTTP routes. Without this, NestJS wouldn't know about your `/auth/login`, `/auth/signup` routes.

```typescript
    providers: [AuthService, JwtStrategy],
```
**What:** Registers services and strategies.
**Why:** **Providers** are things that can be **injected** into other classes. `AuthService` contains business logic. `JwtStrategy` contains token verification logic. NestJS creates single instances of these and shares them wherever needed (this is called **Dependency Injection**).

```typescript
    exports: [JwtStrategy, PassportModule, JwtModule],
```
**What:** Makes these available to OTHER modules that import `AuthModule`.
**Why:** If another module (e.g., a future `PaymentModule`) needs JWT protection, it can import `AuthModule` and use these exported providers without re-configuring them.

---

## 7. 🎯 auth.controller.ts — Routes & Request Handling

The controller defines **what URLs exist** and **what parameters they accept**. It does NOT contain business logic — it just forwards requests to the service.

```typescript
@Controller('auth')
export class AuthController {
```
**What:** `@Controller('auth')` → all routes in this class start with `/auth`. Combined with the global prefix in `main.ts`, the full path becomes `/api/auth/...`.

```typescript
    constructor(private authService: AuthService) { }
```
**What:** **Dependency Injection** — NestJS automatically creates an `AuthService` instance and passes it here.
**Why:** `private` keyword in constructor does TWO things in TypeScript:
1. Declares a class property `this.authService`
2. Assigns the constructor parameter to it

So this one line is shorthand for:
```typescript
private authService: AuthService;
constructor(authService: AuthService) {
    this.authService = authService;
}
```

### Signup Route

```typescript
    @Post('signup')
    signup(@Body() dto: SignupDto) {
        return this.authService.signup(dto);
    }
```
- `@Post('signup')` → this method handles `POST /api/auth/signup` requests
- `@Body()` → extracts the JSON body from the request
- `dto: SignupDto` → the body is validated against `SignupDto` rules (thanks to our `ValidationPipe` in main.ts)
- `return this.authService.signup(dto)` → forward to the service (where the real logic lives)

### Login Route

```typescript
    @Post('login')
    login(@Body() dto: LoginDto) {
        return this.authService.login(dto);
    }
```
Same pattern as signup — validates body with `LoginDto`, forwards to service.

### Profile Route (Protected!)

```typescript
    @UseGuards(JwtAuthGuard)
    @Get('profile')
    getProfile(@Req() req: any) {
        return this.authService.getProfile(req.user.sub);
    }
```
- `@UseGuards(JwtAuthGuard)` → **THIS IS THE LOCK** 🔒. Before this function runs, NestJS checks if the request has a valid JWT token. If not → auto `401 Unauthorized`.
- `@Get('profile')` → handles `GET /api/auth/profile`
- `@Req() req` → the raw request object. After the guard verifies the token, it attaches user data to `req.user`.
- `req.user.sub` → the user ID extracted from the JWT token (set during the `validate` method in `JwtStrategy`)

### Subscribe Route (Protected!)

```typescript
    @UseGuards(JwtAuthGuard)
    @Post('subscribe')
    subscribe(@Req() req: any, @Body() dto: SubscribeDto) {
        return this.authService.subscribe(req.user.sub, dto);
    }
```
- Protected by JWT guard — only logged-in users can subscribe
- Gets user ID from token (`req.user.sub`) and plan from body (`dto`)

### Get Subscription Route (Protected!)

```typescript
    @UseGuards(JwtAuthGuard)
    @Get('subscription')
    getSubscription(@Req() req: any) {
        return this.authService.getSubscription(req.user.sub);
    }
```
- Protected by JWT guard
- Returns the current user's subscription status

---

## 8. ⚙️ auth.service.ts — Business Logic

This is where the **real work** happens. The controller just forwards — the service thinks.

### Constructor (Dependency Injection)

```typescript
@Injectable()
export class AuthService {
    constructor(
        @InjectRepository(User)
        private userRepo: Repository<User>,

        @InjectRepository(Subscription)
        private subRepo: Repository<Subscription>,

        private jwtService: JwtService,
    ) { }
```
- `@Injectable()` → tells NestJS this class can be injected into other classes
- `@InjectRepository(User)` → gives you a **Repository** object for the `users` table. A Repository is like a helper that knows how to do `SELECT`, `INSERT`, `UPDATE`, `DELETE` on that specific table.
- `Repository<User>` → typed so you get autocomplete and type safety
- `JwtService` → the service that creates and verifies JWT tokens (comes from `JwtModule`)

### signup() Method

```typescript
    async signup(dto: SignupDto) {
```
**What:** `async` because database operations are asynchronous (they take time).

```typescript
        const existing = await this.userRepo.findOne({
            where: { email: dto.email },
        });
        if (existing) {
            throw new ConflictException('Email already registered');
        }
```
**What:** Check if email already exists. `findOne()` runs: `SELECT * FROM users WHERE email = 'xxx' LIMIT 1`.
**Why:** `ConflictException` returns HTTP `409 Conflict` — a specific error code that means "this resource already exists".

```typescript
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(dto.password, salt);
```
**What:** Hash the password using bcrypt.
**Why:** Never store plain text passwords!
- `genSalt(10)` → creates a random "salt" with cost factor 10. Higher = slower = more secure.
- `hash(password, salt)` → combines the password + salt → produces something like `$2b$10$X7z...` (60 characters, irreversible)
- Even if someone steals your database, they can't read the passwords!

```typescript
        const user = this.userRepo.create({
            name: dto.name,
            email: dto.email,
            password: hashedPassword,
        });
        await this.userRepo.save(user);
```
**What:**
- `create()` → creates a User **object** in memory (NOT in the database yet!)
- `save()` → actually runs `INSERT INTO users (name, email, password) VALUES (...)` in PostgreSQL

**Why two steps?** `create()` lets you set properties and TypeORM handles auto-generated fields. `save()` commits to the database.

```typescript
        const token = this.jwtService.sign({ sub: user.id, email: user.email });
```
**What:** Creates a JWT token containing the user's ID and email.
**Why:** The frontend stores this token and sends it with every future request. The payload `{ sub: user.id, email: user.email }` is baked INTO the token (encoded, not encrypted — anyone can read it, but nobody can modify it without the secret key).

- `sub` is a JWT convention meaning "subject" (who this token is for)

```typescript
        return {
            message: 'Account created successfully',
            token,
            user: { id: user.id, name: user.name, email: user.email },
        };
```
**What:** Returns the token and user info to the frontend.
**Why:** Notice we **don't** return `password`! We carefully pick only safe fields.

### login() Method

```typescript
        const user = await this.userRepo.findOne({
            where: { email: dto.email },
        });
        if (!user) {
            throw new UnauthorizedException('Invalid email or password');
        }
```
**What:** Find user by email. If not found → `401 Unauthorized`.
**Why:** We say "Invalid email or password" (not "Email not found") for security. We don't want attackers to know which emails exist in our system.

```typescript
        const isMatch = await bcrypt.compare(dto.password, user.password);
        if (!isMatch) {
            throw new UnauthorizedException('Invalid email or password');
        }
```
**What:** `bcrypt.compare()` takes the plain password + the stored hash and checks if they match.
**Why:** You can't "un-hash" a password. Instead, bcrypt hashes the input the same way and compares the results.

```typescript
        const token = this.jwtService.sign({ sub: user.id, email: user.email });
```
**What:** Generate JWT token — same as signup.

### subscribe() Method

```typescript
        const existing = await this.subRepo.findOne({
            where: { userId, isActive: true },
        });
        if (existing) {
            throw new BadRequestException('You already have an active subscription');
        }
```
**What:** Check if user already has an active subscription to prevent duplicates.
**Why:** `BadRequestException` → HTTP `400 Bad Request`.

```typescript
        const now = new Date();
        const expiresAt = new Date(now);
        if (dto.plan === 'monthly') {
            expiresAt.setMonth(expiresAt.getMonth() + 1);  // +1 month
        } else {
            expiresAt.setFullYear(expiresAt.getFullYear() + 1);  // +1 year
        }
```
**What:** Calculate expiry date based on plan.
**Why:** `new Date(now)` creates a **copy** (not a reference). Without this, modifying `expiresAt` would also modify `now`!

```typescript
        const subscription = this.subRepo.create({ ... });
        await this.subRepo.save(subscription);
```
**What:** Same pattern as user signup — create object, then save to database.

### getSubscription() Method

```typescript
        const subscription = await this.subRepo.findOne({
            where: { userId, isActive: true },
        });

        if (!subscription) {
            return { hasSubscription: false, subscription: null };
        }

        return {
            hasSubscription: true,
            subscription: { ... },
        };
```
**What:** Look for an active subscription for this user. Return a simple true/false flag.
**Why:** The frontend checks `hasSubscription` to decide whether to show unlimited or limited mode.

---

## 9. 🔑 jwt.strategy.ts — Token Verification

This file teaches Passport HOW to verify JWT tokens.

```typescript
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
```
**What:** Creates a class that extends Passport's base JWT Strategy.
**Why:** `PassportStrategy(Strategy)` is a mixin — it combines NestJS's injectable pattern with Passport's strategy pattern.

```typescript
    constructor(configService: ConfigService) {
        super({
            jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
            ignoreExpiration: false,
            secretOrKey: configService.get<string>('JWT_SECRET', 'fallback_secret'),
        });
    }
```
**What:** Tells Passport:
- `jwtFromRequest` → where to find the token: in the `Authorization: Bearer <token>` header
- `ignoreExpiration: false` → reject expired tokens (important for security!)
- `secretOrKey` → the same secret used to sign the token (must match!)

**How it works:** When a request comes in with `@UseGuards(JwtAuthGuard)`:
1. Passport extracts the token from the `Authorization` header
2. Verifies the signature using the secret key
3. Checks if it's expired
4. If all good → calls `validate()` with the decoded payload

```typescript
    validate(payload: { sub: number; email: string }) {
        return { sub: payload.sub, email: payload.email };
    }
```
**What:** After the token is verified, this method extracts the useful data.
**Why:** Whatever you return here becomes `req.user` in your controllers. So when you write `req.user.sub`, that's the user's ID that was embedded in the token during signup/login.

---

## 10. 🛡️ jwt-auth.guard.ts — The Lock

```typescript
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') { }
```

**What:** The simplest file in the entire project! Just 1 line of actual code.
**Why:** `AuthGuard('jwt')` creates a guard that uses the `'jwt'` strategy (our `JwtStrategy`). When you write `@UseGuards(JwtAuthGuard)` on a route, NestJS:

1. Intercepts the request BEFORE it reaches the controller method
2. Runs the JWT strategy (extract → verify → validate)
3. If token is valid → allows the request through, sets `req.user`
4. If token is invalid/missing → auto-returns `401 Unauthorized`

---

## 🔄 Complete Request Flow

Here's what happens when the frontend calls `POST /api/auth/subscribe` with a JWT token:

```mermaid
sequenceDiagram
    participant F as Frontend
    participant M as main.ts
    participant G as JwtAuthGuard
    participant S as JwtStrategy
    participant VP as ValidationPipe
    participant C as AuthController
    participant SV as AuthService
    participant DB as PostgreSQL

    F->>M: POST /api/auth/subscribe<br/>Header: Bearer eyJhbGciOi...<br/>Body: { plan: "monthly" }
    M->>VP: Validate body against SubscribeDto
    VP-->>M: ✅ Valid
    M->>G: Check authentication
    G->>S: Extract & verify JWT token
    S->>S: Decode token → { sub: 5, email: "..." }
    S-->>G: ✅ Valid → set req.user = { sub: 5, email: "..." }
    G-->>C: Request allowed
    C->>SV: subscribe(5, { plan: "monthly" })
    SV->>DB: SELECT * FROM users WHERE id = 5
    DB-->>SV: User found ✅
    SV->>DB: SELECT * FROM subscriptions WHERE user_id = 5 AND is_active = true
    DB-->>SV: No existing subscription ✅
    SV->>DB: INSERT INTO subscriptions (user_id, plan, is_active, started_at, expires_at)
    DB-->>SV: Saved ✅
    SV-->>C: { message: "Subscription activated!", subscription: {...} }
    C-->>F: 201 Created + JSON response
```

---

## 🧩 Key NestJS Concepts Summary

| Concept | What it is | Your file |
|---------|-----------|-----------|
| **Module** | Groups related features together | `auth.module.ts` |
| **Controller** | Handles HTTP requests (routes) | `auth.controller.ts` |
| **Service** | Contains business logic | `auth.service.ts` |
| **Entity** | Maps a class to a database table | `user.entity.ts`, `subscription.entity.ts` |
| **DTO** | Validates incoming request data | `signup.dto.ts`, `login.dto.ts`, `subscribe.dto.ts` |
| **Guard** | Blocks unauthorized requests | `jwt-auth.guard.ts` |
| **Strategy** | Defines HOW authentication works | `jwt.strategy.ts` |
| **Pipe** | Transforms/validates data | `ValidationPipe` in `main.ts` |
| **Repository** | Database CRUD operations | Injected via `@InjectRepository()` |
| **Decorator** | `@Something()` — adds metadata to classes/methods/properties | Everywhere! |
| **Dependency Injection** | NestJS creates & provides instances automatically | Constructor parameters |
