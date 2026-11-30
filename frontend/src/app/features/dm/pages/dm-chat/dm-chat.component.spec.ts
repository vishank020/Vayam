import { Subject, of } from 'rxjs';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { NgZone } from '@angular/core';
import { DmChatComponent } from './dm-chat.component';
import { DmService, MessageResponse } from '../../../../core/dm.service';
import { AuthService } from '../../../../core/auth.service';
import { WebSocketService } from '../../../../core/websocket.service';
import { SeoService } from '../../../../core/seo.service';

/**
 * A sent message reaches the sender twice: as the HTTP response and as the
 * WebSocket echo on the conversation topic. Whichever arrives second must not
 * add the message again.
 */
describe('DmChatComponent sending', () => {
  let component: DmChatComponent;
  let dmService: jasmine.SpyObj<DmService>;
  let socket: Subject<MessageResponse>;
  let response: Subject<MessageResponse>;

  const sent = { id: 'm1', senderId: 'me', body: 'hello', sentAt: '2026-12-01T00:00:00Z' } as MessageResponse;

  beforeEach(() => {
    socket = new Subject<MessageResponse>();
    response = new Subject<MessageResponse>();
    dmService = jasmine.createSpyObj<DmService>('DmService', ['getMessages', 'sendMessage', 'markAsRead']);
    dmService.getMessages.and.returnValue(of({ content: [] } as any));
    dmService.sendMessage.and.returnValue(response);
    dmService.markAsRead.and.returnValue(of(undefined as any));
    const authService = jasmine.createSpyObj<AuthService>('AuthService', ['checkAuth']);
    authService.checkAuth.and.returnValue(of({ id: 'me' } as any));
    const wsService = jasmine.createSpyObj<WebSocketService>('WebSocketService', ['subscribeToConversation']);
    wsService.subscribeToConversation.and.returnValue(socket);
    const route = { snapshot: { paramMap: convertToParamMap({ id: 'c1' }) } } as unknown as ActivatedRoute;
    const seo = jasmine.createSpyObj<SeoService>('SeoService', ['updateMeta']);

    component = new DmChatComponent(route, dmService, authService, wsService, {} as NgZone, seo);
    component.ngOnInit();
    component.newMessage = 'hello';
  });

  afterEach(() => component.ngOnDestroy());

  it('shows the message once when the WebSocket echo arrives first', () => {
    component.send();
    socket.next({ ...sent });
    response.next({ ...sent });
    expect(component.messages.length).toBe(1);
  });

  it('shows the message once when the HTTP response arrives first', () => {
    component.send();
    response.next({ ...sent });
    socket.next({ ...sent });
    expect(component.messages.length).toBe(1);
  });
});
