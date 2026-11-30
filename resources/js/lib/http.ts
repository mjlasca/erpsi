export type ValidationErrors = Record<string, string[]>;

export class ValidationError extends Error {
    constructor(public errors: ValidationErrors) {
        super('validation');
    }
}

function csrfToken(): string {
    const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);

    return match ? decodeURIComponent(match[1]) : '';
}

async function request<T>(
    method: string,
    url: string,
    body?: unknown,
): Promise<T> {
    const response = await fetch(url, {
        method,
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            'X-XSRF-TOKEN': csrfToken(),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
    });

    if (response.status === 422) {
        const payload = (await response.json()) as { errors?: ValidationErrors };

        throw new ValidationError(payload.errors ?? {});
    }

    if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}`);
    }

    return (await response.json()) as T;
}

export function getJson<T>(url: string): Promise<T> {
    return request<T>('GET', url);
}

export function postJson<T>(url: string, body: unknown): Promise<T> {
    return request<T>('POST', url, body);
}
