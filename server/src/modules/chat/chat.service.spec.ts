import { ChatService } from './chat.service';

describe('ChatService - getMyConversations', () => {
  let service: ChatService;

  const mockPrisma = {
    $transaction: jest.fn(),
    conversation: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
    message: {
      count: jest.fn(),
    },
  };

  const firebaseUser = {
    uid: 'firebase-user-1',
  };

  const databaseUser = {
    id: 'user-1',
    firebaseUid: 'firebase-user-1',
  };

  const createConversation = (overrides: Record<string, unknown> = {}) => ({
    id: 'conversation-1',
    type: 'DIRECT',
    name: null,
    imageUrl: null,
    updatedAt: new Date('2026-01-10'),
    members: [
      {
        userId: 'user-1',
        isVisible: true,
        lastReadAt: new Date('2026-01-09'),
        joinedAt: new Date('2026-01-01'),
        user: {
          id: 'user-1',
          fullName: 'John Smith',
          image: null,
        },
      },
      {
        userId: 'user-2',
        isVisible: true,
        lastReadAt: null,
        joinedAt: new Date('2026-01-01'),
        user: {
          id: 'user-2',
          fullName: 'Mary Jones',
          image: null,
        },
      },
    ],
    messages: [
      {
        id: 'message-1',
        conversationId: 'conversation-1',
        senderId: 'user-2',
        content: 'Hello',
        createdAt: new Date('2026-01-10'),
      },
    ],
    ...overrides,
  });

  beforeEach(() => {
    jest.clearAllMocks();

    // Create a lightweight service instance without invoking
    // the real constructor or connecting to the database.
    service = Object.create(ChatService.prototype) as ChatService;

    // Supply the Prisma mock used by the method.
    Object.assign(service, { prisma: mockPrisma });

    // Mock the existing findUser method.
    jest.spyOn(service as any, 'findUser').mockResolvedValue(databaseUser);

    // The service uses Prisma's array transaction form.
    // Mock it to return conversations and their total count.
    mockPrisma.$transaction.mockResolvedValue([[createConversation()], 1]);

    mockPrisma.message.count.mockResolvedValue(2); 
  });

  it('retrieves conversations for the authenticated user', async () => {
    const result = await service.getMyConversations(firebaseUser);

    expect(result.success).toBe(true);
    expect(result.data).toHaveLength(1);
    expect(result.data[0].id).toBe('conversation-1');
    expect(result.data[0].name).toBe('Mary Jones');
    expect(result.data[0].lastMessage?.id).toBe('message-1');
    expect(result.data[0].unreadCount).toBe(2);

    expect(mockPrisma.conversation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          AND: [
            {
              members: {
                some: {
                  userId: 'user-1',
                  isVisible: true,
                },
              },
            },
          ],
        },
      }),
    );
  });

  it('returns correct pagination metadata', async () => {
    mockPrisma.$transaction.mockResolvedValue([[createConversation()], 25]);

    const result = await service.getMyConversations(firebaseUser, 2, 10);

    expect(result.pagination).toEqual({
      page: 2,
      limit: 10,
      total: 25,
      totalPages: 3,
      hasNextPage: true,
    });

    expect(mockPrisma.conversation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 10,
        take: 10,
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      }),
    );
  });

  it('filters conversations by GROUP type', async () => {
    mockPrisma.$transaction.mockResolvedValue([
      [
        createConversation({
          id: 'group-1',
          type: 'GROUP',
          name: 'Development Team',
        }),
      ],
      1,
    ]);

    const result = await service.getMyConversations(
      firebaseUser,
      1,
      50,
      undefined,
      'GROUP',
    );

    expect(result.data[0].type).toBe('GROUP');
    expect(result.data[0].name).toBe('Development Team');

    expect(mockPrisma.conversation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          AND: [expect.any(Object), { type: 'GROUP' }],
        },
      }),
    );
  });

  it('filters conversations by DIRECT type', async () => {
    await service.getMyConversations(firebaseUser, 1, 50, undefined, 'DIRECT');

    expect(mockPrisma.conversation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          AND: [expect.any(Object), { type: 'DIRECT' }],
        },
      }),
    );
  });

  it('searches group names and other users names', async () => {
    await service.getMyConversations(firebaseUser, 1, 50, 'Mary');

    expect(mockPrisma.conversation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          AND: [
            expect.any(Object),
            {
              OR: [
                {
                  type: 'GROUP',
                  name: {
                    contains: 'Mary',
                    mode: 'insensitive',
                  },
                },
                {
                  type: 'DIRECT',
                  members: {
                    some: {
                      userId: {
                        not: 'user-1',
                      },
                      user: {
                        fullName: {
                          contains: 'Mary',
                          mode: 'insensitive',
                        },
                      },
                    },
                  },
                },
              ],
            },
          ],
        },
      }),
    );
  });

  it('calculates unread counts using lastReadAt', async () => {
    const result = await service.getMyConversations(firebaseUser);

    expect(result.data[0].unreadCount).toBe(2);

    expect(mockPrisma.message.count).toHaveBeenCalledWith({
      where: {
        conversationId: 'conversation-1',
        senderId: {
          not: 'user-1',
        },
        createdAt: {
          gt: new Date('2026-01-09'),
        },
      },
    });
  });

  it('calculates unread counts independently for multiple conversations', async () => {
    // Arrange: Each conversation has a different lastReadAt.
    const firstConversation = createConversation({
      id: 'conversation-1',
      members: [
        {
          userId: 'user-1',
          lastReadAt: new Date('2026-01-09'),
          joinedAt: new Date('2026-01-01'),
          user: {
            id: 'user-1',
            fullName: 'John Smith',
            image: null,
          },
        },
        {
          userId: 'user-2',
          user: {
            id: 'user-2',
            fullName: 'Mary Jones',
            image: null,
          },
        },
      ],
    });

    const secondConversation = createConversation({
      id: 'conversation-2',
      members: [
        {
          userId: 'user-1',
          lastReadAt: new Date('2026-01-05'),
          joinedAt: new Date('2026-01-01'),
          user: {
            id: 'user-1',
            fullName: 'John Smith',
            image: null,
          },
        },
        {
          userId: 'user-3',
          user: {
            id: 'user-3',
            fullName: 'Sarah Wilson',
            image: null,
          },
        },
      ],
    });

    mockPrisma.$transaction.mockResolvedValue([
      [firstConversation, secondConversation],
      2,
    ]);

    // Simulate different unread counts for each conversation.
    mockPrisma.message.count.mockImplementation(
      async ({ where }: { where: { conversationId: string } }) => {
        if (where.conversationId === 'conversation-1') {
          return 2;
        }

        if (where.conversationId === 'conversation-2') {
          return 5;
        }

        return 0;
      },
    );

    // Act
    const result = await service.getMyConversations(firebaseUser);

    // Assert: Each conversation retains its own unread count.
    expect(result.data).toHaveLength(2);

    expect(result.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'conversation-1',
          unreadCount: 2,
        }),
        expect.objectContaining({
          id: 'conversation-2',
          unreadCount: 5,
        }),
      ]),
    );

    // Verify each conversation uses its own lastReadAt.
    expect(mockPrisma.message.count).toHaveBeenCalledWith({
      where: {
        conversationId: 'conversation-1',
        senderId: { not: 'user-1' },
        createdAt: {
          gt: new Date('2026-01-09'),
        },
      },
    });

    expect(mockPrisma.message.count).toHaveBeenCalledWith({
      where: {
        conversationId: 'conversation-2',
        senderId: { not: 'user-1' },
        createdAt: {
          gt: new Date('2026-01-05'),
        },
      },
    });

    expect(mockPrisma.message.count).toHaveBeenCalledTimes(2);
  });
  
  it('returns empty results with correct pagination', async () => {
    mockPrisma.$transaction.mockResolvedValue([[], 0]);

    const result = await service.getMyConversations(firebaseUser);

    expect(result.data).toEqual([]);
    expect(result.pagination).toEqual({
      page: 1,
      limit: 50,
      total: 0,
      totalPages: 0,
      hasNextPage: false,
    });

    expect(mockPrisma.message.count).not.toHaveBeenCalled();
  });

  it('limits page size to a maximum of 100', async () => {
    await service.getMyConversations(firebaseUser, 1, 500);

    expect(mockPrisma.conversation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 0,
        take: 100,
      }),
    );
  });
});
