import '@adonisjs/inertia/types'

import type { VNodeProps, AllowedComponentProps, ComponentInstance } from 'vue'

type ExtractProps<T> = Omit<
  ComponentInstance<T>['$props'],
  keyof VNodeProps | keyof AllowedComponentProps
>

declare module '@adonisjs/inertia/types' {
  export interface InertiaPages {
    'auth/login': ExtractProps<(typeof import('../../inertia/pages/auth/login.vue'))['default']>
    'auth/setup': ExtractProps<(typeof import('../../inertia/pages/auth/setup.vue'))['default']>
    'errors/not_found': ExtractProps<(typeof import('../../inertia/pages/errors/not_found.vue'))['default']>
    'errors/server_error': ExtractProps<(typeof import('../../inertia/pages/errors/server_error.vue'))['default']>
    'home': ExtractProps<(typeof import('../../inertia/pages/home.vue'))['default']>
    'kinds/index': ExtractProps<(typeof import('../../inertia/pages/kinds/index.vue'))['default']>
    'kinds/show': ExtractProps<(typeof import('../../inertia/pages/kinds/show.vue'))['default']>
    'lists/index': ExtractProps<(typeof import('../../inertia/pages/lists/index.vue'))['default']>
    'lists/show': ExtractProps<(typeof import('../../inertia/pages/lists/show.vue'))['default']>
    'products/index': ExtractProps<(typeof import('../../inertia/pages/products/index.vue'))['default']>
    'products/show': ExtractProps<(typeof import('../../inertia/pages/products/show.vue'))['default']>
    'settings/index': ExtractProps<(typeof import('../../inertia/pages/settings/index.vue'))['default']>
    'stores/index': ExtractProps<(typeof import('../../inertia/pages/stores/index.vue'))['default']>
    'trips/show': ExtractProps<(typeof import('../../inertia/pages/trips/show.vue'))['default']>
  }
}
