import { Injectable, UnauthorizedException, ConflictException, ForbiddenException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { UserService } from '../user/user.service';
import { User, UserRole } from '../user/user.entity';
import { LoginDto, RegisterDto } from './auth.dto';

@Injectable()
export class AuthService {
  private readonly ADMIN_INVITE_CODE: string;

  constructor(
    private userService: UserService,
    private jwtService: JwtService,
    configService: ConfigService,
  ) {
    this.ADMIN_INVITE_CODE = configService.get('ADMIN_INVITE_CODE', 'supermew-admin-2026');
  }

  async login(loginDto: LoginDto): Promise<{ accessToken: string; user: Partial<User> }> {
    const user = await this.userService.findByUsername(loginDto.username);
    if (!user) {
      throw new UnauthorizedException('用户名或密码错误');
    }

    const isPasswordValid = await this.userService.validatePassword(user, loginDto.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('用户名或密码错误');
    }

    const payload = { sub: user.id, username: user.username, role: user.role };
    const accessToken = this.jwtService.sign(payload);

    return {
      accessToken,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
      },
    };
  }

  async register(registerDto: RegisterDto): Promise<{ accessToken: string; user: Partial<User> }> {
    const existingUser = await this.userService.findByUsername(registerDto.username);
    if (existingUser) {
      throw new ConflictException('用户名已存在');
    }

    const role = this.resolveRole(registerDto.role, registerDto.adminCode);
    const user = await this.userService.create(registerDto.username, registerDto.password, role);

    const payload = { sub: user.id, username: user.username, role: user.role };
    const accessToken = this.jwtService.sign(payload);

    return {
      accessToken,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
      },
    };
  }

  private resolveRole(requestedRole: string | undefined, adminCode: string | undefined): UserRole {
    const role = (requestedRole || 'user').toLowerCase();
    if (role !== 'admin') {
      return UserRole.USER;
    }
    if (this.ADMIN_INVITE_CODE && adminCode === this.ADMIN_INVITE_CODE) {
      return UserRole.ADMIN;
    }
    throw new ForbiddenException('管理员邀请码错误');
  }

  async getCurrentUser(userId: number): Promise<Partial<User>> {
    const user = await this.userService.findById(userId);
    if (!user) {
      throw new UnauthorizedException('用户不存在');
    }
    return {
      id: user.id,
      username: user.username,
      role: user.role,
    };
  }
}
