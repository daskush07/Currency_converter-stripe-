// auth.service.ts
// Handles user authentication — signup, login, and profile

import {
    Injectable,
    UnauthorizedException,
    ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { User } from '../entities/user.entity.js';
import { SignupDto } from './dto/signup.dto.js';
import { LoginDto } from './dto/login.dto.js';

@Injectable()
export class AuthService {
    constructor(
        @InjectRepository(User)
        private userRepo: Repository<User>,

        private jwtService: JwtService,
    ) { }

    // ──────────────────────────────────────
    // Sign Up — create a new account
    // ──────────────────────────────────────
    async signup(dto: SignupDto) {
        // Check if email already exists
        const existing = await this.userRepo.findOne({
            where: { email: dto.email },
        });
        if (existing) {
            throw new ConflictException('Email already registered');
        }

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(dto.password, salt);

        // Save user
        const user = this.userRepo.create({
            name: dto.name,
            email: dto.email,
            password: hashedPassword,
        });
        await this.userRepo.save(user);

        // Generate JWT
        const token = this.jwtService.sign({ sub: user.id, email: user.email });

        return {
            message: 'Account created successfully',
            token,
            user: { id: user.id, name: user.name, email: user.email },
        };
    }

    // ──────────────────────────────────────
    // Login — sign in with email & password
    // ──────────────────────────────────────
    async login(dto: LoginDto) {
        const user = await this.userRepo.findOne({
            where: { email: dto.email },
        });
        if (!user) {
            throw new UnauthorizedException('Invalid email or password');
        }

        const isMatch = await bcrypt.compare(dto.password, user.password);
        if (!isMatch) {
            throw new UnauthorizedException('Invalid email or password');
        }

        const token = this.jwtService.sign({ sub: user.id, email: user.email });

        return {
            message: 'Login successful',
            token,
            user: { id: user.id, name: user.name, email: user.email },
        };
    }

    // ──────────────────────────────────────
    // Get Profile — return user info
    // ──────────────────────────────────────
    async getProfile(userId: number) {
        const user = await this.userRepo.findOne({ where: { id: userId } });
        if (!user) {
            throw new UnauthorizedException('User not found');
        }

        return {
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                createdAt: user.createdAt,
            },
        };
    }
}
