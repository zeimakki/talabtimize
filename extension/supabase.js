class SupabaseClient {
  constructor(url, anonKey) {
    this.url = url;
    this.anonKey = anonKey;
    this.accessToken = null;
  }

  async request(endpoint, options = {}) {
    const headers = {
      'Content-Type': 'application/json',
      'apikey': this.anonKey,
      ...options.headers
    };

    if (this.accessToken) {
      headers['Authorization'] = `Bearer ${this.accessToken}`;
    }

    const response = await fetch(`${this.url}${endpoint}`, {
      ...options,
      headers
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || data.msg || 'Request failed');
    }

    return data;
  }

  async signUp(email, password) {
    const data = await this.request('/auth/v1/signup', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });

    if (data.access_token) {
      this.accessToken = data.access_token;
      await this.saveSession(data);
    }

    return data;
  }

  async signIn(email, password) {
    const data = await this.request('/auth/v1/token?grant_type=password', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });

    if (data.access_token) {
      this.accessToken = data.access_token;
      await this.saveSession(data);
    }

    return data;
  }

  async signOut() {
    if (this.accessToken) {
      try {
        await this.request('/auth/v1/logout', {
          method: 'POST'
        });
      } catch (e) {
        console.error('Logout error:', e);
      }
    }

    this.accessToken = null;
    await chrome.storage.local.remove(['supabase_session']);
  }

  async getSession() {
    return new Promise((resolve) => {
      chrome.storage.local.get(['supabase_session'], (result) => {
        if (result.supabase_session) {
          this.accessToken = result.supabase_session.access_token;
          resolve(result.supabase_session);
        } else {
          resolve(null);
        }
      });
    });
  }

  async saveSession(session) {
    return new Promise((resolve) => {
      chrome.storage.local.set({ supabase_session: session }, resolve);
    });
  }

  async from(table) {
    return new SupabaseQuery(this, table);
  }
}

class SupabaseQuery {
  constructor(client, table) {
    this.client = client;
    this.table = table;
    this.selectFields = '*';
    this.filters = [];
    this.orderByField = null;
    this.orderAscending = true;
    this.limitCount = null;
  }

  select(fields = '*') {
    this.selectFields = fields;
    return this;
  }

  eq(column, value) {
    this.filters.push(`${column}=eq.${value}`);
    return this;
  }

  order(column, options = {}) {
    this.orderByField = column;
    this.orderAscending = options.ascending !== false;
    return this;
  }

  limit(count) {
    this.limitCount = count;
    return this;
  }

  async execute(method = 'GET', body = null) {
    try {
      let endpoint = `/rest/v1/${this.table}?select=${this.selectFields}`;

      if (this.filters.length > 0) {
        endpoint += '&' + this.filters.join('&');
      }

      if (this.orderByField) {
        endpoint += `&order=${this.orderByField}.${this.orderAscending ? 'asc' : 'desc'}`;
      }

      if (this.limitCount) {
        endpoint += `&limit=${this.limitCount}`;
      }

      const options = { method };

      if (body) {
        options.body = JSON.stringify(body);
        options.headers = {
          'Prefer': 'return=representation'
        };
      }

      const data = await this.client.request(endpoint, options);
      return { data, error: null };
    } catch (error) {
      console.error('Execute error:', error);
      return { data: null, error };
    }
  }

  async insert(values) {
    const endpoint = `/rest/v1/${this.table}`;
    const body = Array.isArray(values) ? values : [values];

    const options = {
      method: 'POST',
      body: JSON.stringify(body),
      headers: {
        'Prefer': 'return=representation'
      }
    };

    try {
      const data = await this.client.request(endpoint, options);
      return { data, error: null };
    } catch (error) {
      return { data: null, error };
    }
  }

  async update(values) {
    let endpoint = `/rest/v1/${this.table}?`;

    if (this.filters.length > 0) {
      endpoint += this.filters.join('&');
    }

    const options = {
      method: 'PATCH',
      body: JSON.stringify(values),
      headers: {
        'Prefer': 'return=representation'
      }
    };

    try {
      const data = await this.client.request(endpoint, options);
      return { data, error: null };
    } catch (error) {
      return { data: null, error };
    }
  }

  async delete() {
    let endpoint = `/rest/v1/${this.table}?`;

    if (this.filters.length > 0) {
      endpoint += this.filters.join('&');
    }

    const options = {
      method: 'DELETE',
      headers: {
        'Prefer': 'return=representation'
      }
    };

    try {
      const data = await this.client.request(endpoint, options);
      return { data, error: null };
    } catch (error) {
      return { data: null, error };
    }
  }

  async maybeSingle() {
    const result = await this.execute();
    if (result.data && result.data.length > 0) {
      return { data: result.data[0], error: null };
    }
    return { data: null, error: null };
  }
}
