import '@adonisjs/inertia/types'

import type { VNodeProps, AllowedComponentProps, ComponentInstance } from 'vue'

type ExtractProps<T> = Omit<
  ComponentInstance<T>['$props'],
  keyof VNodeProps | keyof AllowedComponentProps
>

declare module '@adonisjs/inertia/types' {
  export interface InertiaPages {
    'access/index': ExtractProps<(typeof import('../../inertia/pages/access/index.vue'))['default']>
    'apps/index': ExtractProps<(typeof import('../../inertia/pages/apps/index.vue'))['default']>
    'auth/consent': ExtractProps<(typeof import('../../inertia/pages/auth/consent.vue'))['default']>
    'auth/invite': ExtractProps<(typeof import('../../inertia/pages/auth/invite.vue'))['default']>
    'auth/login': ExtractProps<(typeof import('../../inertia/pages/auth/login.vue'))['default']>
    'clients/allow_redirect': ExtractProps<(typeof import('../../inertia/pages/clients/allow_redirect.vue'))['default']>
    'clients/index': ExtractProps<(typeof import('../../inertia/pages/clients/index.vue'))['default']>
    'errors/not_found': ExtractProps<(typeof import('../../inertia/pages/errors/not_found.vue'))['default']>
    'errors/server_error': ExtractProps<(typeof import('../../inertia/pages/errors/server_error.vue'))['default']>
    'home': ExtractProps<(typeof import('../../inertia/pages/home.vue'))['default']>
    'people/index': ExtractProps<(typeof import('../../inertia/pages/people/index.vue'))['default']>
  }
}
