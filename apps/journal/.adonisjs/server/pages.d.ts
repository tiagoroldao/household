import '@adonisjs/inertia/types'

import type { VNodeProps, AllowedComponentProps, ComponentInstance } from 'vue'

type ExtractProps<T> = Omit<
  ComponentInstance<T>['$props'],
  keyof VNodeProps | keyof AllowedComponentProps
>

declare module '@adonisjs/inertia/types' {
  export interface InertiaPages {
    'access_log/index': ExtractProps<(typeof import('../../inertia/pages/access_log/index.vue'))['default']>
    'entries/edit': ExtractProps<(typeof import('../../inertia/pages/entries/edit.vue'))['default']>
    'entries/index': ExtractProps<(typeof import('../../inertia/pages/entries/index.vue'))['default']>
    'entries/new': ExtractProps<(typeof import('../../inertia/pages/entries/new.vue'))['default']>
    'entries/show': ExtractProps<(typeof import('../../inertia/pages/entries/show.vue'))['default']>
    'errors/not_found': ExtractProps<(typeof import('../../inertia/pages/errors/not_found.vue'))['default']>
    'errors/server_error': ExtractProps<(typeof import('../../inertia/pages/errors/server_error.vue'))['default']>
    'errors/setup_needed': ExtractProps<(typeof import('../../inertia/pages/errors/setup_needed.vue'))['default']>
    'threads/index': ExtractProps<(typeof import('../../inertia/pages/threads/index.vue'))['default']>
    'threads/new': ExtractProps<(typeof import('../../inertia/pages/threads/new.vue'))['default']>
    'threads/show': ExtractProps<(typeof import('../../inertia/pages/threads/show.vue'))['default']>
  }
}
