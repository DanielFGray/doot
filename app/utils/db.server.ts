import {
  sql,
  createPool,
  createTypeParserPreset,
  SlonikError,
  TaggedTemplateLiteralInvocation,
  QueryResultRow,
} from 'slonik'
import { createInterceptors } from 'slonik-interceptor-preset'
import { partition } from './index'
import type { CommentInfo, PostInfo } from '~/types'
export { sql } from 'slonik'

if (! process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set')

export const db = createPool(process.env.DATABASE_URL, {
  maximumPoolSize: 10,
  interceptors: [
    ...createInterceptors({
      transformFieldNames: true,
    }),
  ],
  typeParsers: [
    ...createTypeParserPreset(),
    { name: 'citext', parse: value => String(value) },
    { name: 'tag', parse: value => String(value) },
    { name: 'timestamptz', parse: value => new Date(value) },
  ],
})

export const Posts = {
  create: async ({
    userId,
    title,
    body,
    tags,
  }: {
    userId: string
    title: string
    body: string
    tags: string[]
  }): Promise<{ postId: string } | null> => {
    const post = await db.maybeOne<{ postId: string }>(sql`
      select create_post(${title}, ${body}, ${sql.array(tags, sql`tag[]`)}, ${userId}) as "postId"
    `)
    return post
  },

  search: async ({
    query,
    currentUser,
  }: {
    query?: string
    currentUser?: null | { userId: string }
  }) => {
    if (! query || query.length === 0) return
    const possibleTokens = ['tags', 'user']
    const [sortOrder, matchedTokens, wordLiterals] = partition(
      [
        order => order.startsWith('sort:') && ['popularity', 'score'].some(o => order.slice(5) === o),
        word => possibleTokens.some(keyword => word.startsWith(`${keyword}:`)),
      ],
      query.split(/\s+/),
    )
    const sqlFragments = matchedTokens.reduce((acc, s) => {
      const [key, value] = s.split(':')
      switch (key) {
        case 'tags': {
          if (! value) break
          const [notThese, these] = partition([t => t.startsWith('-')], value.split(',').filter(Boolean))
          if (these.length > 0) {
            acc.push(sql`tags @> ${sql.array(these, 'tag')}`)
          }
          if (notThese.length > 0) {
            acc.push(
              sql`not tags @> ${sql.array(
                notThese.map(t => t.slice(1)),
                'tag',
              )}`,
            )
          }
          break
        }
        case 'user': {
          if (value) acc.push(sql`u.username = ${value}`)
          break
        }
      }
      return acc
    }, [] as Array<TaggedTemplateLiteralInvocation<QueryResultRow>>)

    if (sqlFragments.length === 0 && wordLiterals.length === 0) return

    if (matchedTokens.find(s => s.startsWith('tags:'))) {
      const results = await db.any<PostInfo>(
        sql`
          select
            p.post_id,
            title,
            body,
            username,
            tags,
            score,
            comment_count,
            p.created_at,
            p.updated_at,
            popularity,
            vote as "currentUserVoted"
          from posts p
            join users u using (user_id)
            left join posts_votes v
              on p.post_id = v.post_id
              and v.user_id = ${currentUser?.userId ?? null},
            lateral websearch_to_tsquery(${wordLiterals.join(' ')}) as q,
            lateral score_post(p.post_id) as score,
            lateral comment_count(p.post_id),
            lateral post_popularity(score, p.created_at, comment_count) as popularity
          where ${sql.join(
    sqlFragments.concat(wordLiterals.length > 0 ? sql`search @@ q` : []),
    sql` and `,
  )}
        order by ${sortOrder.length > 0 ? sortOrder[0].slice(5) : 'popularity'} desc`,
      )
      return results
    }
    const results = (
      await db.any<{
        data: Array<(PostInfo & { type: 'post' }) | (CommentInfo & { type: 'comment' })>
          }>(sql`
      select * from (
        select jsonb_build_object(
          'type', 'post',
          'postId', p.post_id,
          'title', title,
          'body', body,
          'username', username,
          'tags', tags,
          'score', score,
          'commentCount', comment_count,
          'createdAt', p.created_at,
          'updatedAt', p.updated_at,
          'popularity', popularity,
          'currentUserVoted', v.vote
        ) as data
        from posts p
          join users u using (user_id)
          left join posts_votes v
            on p.post_id = v.post_id
            and v.user_id = ${currentUser?.userId ?? null},
          lateral websearch_to_tsquery(${wordLiterals.join(' ')}) as q,
          lateral score_post(p.post_id) as score,
          lateral comment_count(p.post_id),
          lateral post_popularity(score, p.created_at, comment_count) as popularity
          where ${sql.join(
        sqlFragments.concat(wordLiterals.length > 0 ? sql`search @@ q` : []),
        sql` and `,
      )}
        union all
        select jsonb_build_object(
          'type', 'comment',
          'commentId', c.comment_id,
          'body', body,
          'username', username,
          'score', score,
          'createdAt', c.created_at,
          'updatedAt', c.updated_at,
          'popularity', popularity,
          'currentUserVoted', v.vote,
          'parent', parent
        ) as data
        from posts_comments c
          join users u using(user_id)
          left join comments_votes v
            on v.comment_id = c.comment_id
            and c.user_id = ${currentUser?.userId ?? null},
          lateral websearch_to_tsquery(${wordLiterals.join(' ')}) as q,
          lateral (
            select
              coalesce(sum(
                case vote
                  when 'up' then 1
                  when 'down' then -1
                end
              ), 0) as score
            from
              comments_votes v
            where
              v.comment_id = c.comment_id
          ) as score,
          lateral (select title, post_id as "postId" from posts cp where cp.post_id = c.post_id) as parent,
          lateral post_popularity(score, c.created_at) as popularity
          where ${sql.join(
        sqlFragments.concat(wordLiterals.length > 0 ? sql`c.search @@ q` : []),
        sql` and `,
      )}
      ) as _
      order by data ->> ${sortOrder.length > 0 ? sortOrder[0].slice(5) : 'createdAt'} desc`)
    ).flatMap(r => r.data ?? [])
    return results
  },

  vote: async ({
    postId,
    vote,
    currentUser,
  }: {
    postId: string
    vote: 'up' | 'down' | 'null'
    currentUser: { userId: string }
  }): Promise<void> => {
    if (vote === 'null') {
      await db.any(sql`
        delete from posts_votes
        where user_id = ${currentUser.userId} and post_id = ${postId}
      `)
    } else {
      await db.any(sql`
        insert into posts_votes (user_id, post_id, vote)
        values (${currentUser.userId}, ${postId}, ${vote})
        on conflict (user_id, post_id) do update set vote = ${vote}
      `)
    }
  },

  update: async ({
    title,
    body,
    tags,
    postId,
    userId,
  }: {
    title: string
    body: string
    tags: string[]
    postId: string
    userId: string
  }): Promise<boolean> => {
    const result = await db.query(sql`
      update posts set (title, body, tags) = (
        ${title},
        ${body},
        ${sql.array(tags, sql`tag[]`)}
      ) where user_id = ${userId} and post_id = ${postId}
    `)
    return Boolean(result.rowCount)
  },

  delete: async ({ postId, userId }: { postId: number; userId: string }): Promise<boolean> => {
    try {
      const result = await db.query(sql`
        delete from posts
        where  post_id = ${postId}
        and    user_id = ${userId}
      `)
      return Boolean(result.rowCount)
    } catch (e) {
      console.error(e)
      return false
    }
  },

  withTags: async (
    tags: string[],
    currentUser?: null | { userId: string },
  ): Promise<readonly PostInfo[]> => {
    const posts = await db.any<PostInfo>(sql`
      select * from tag_listing(${sql.array(tags, sql`citext[]`)}, ${currentUser?.userId ?? null})
      order by popularity desc
    `)
    return posts
  },

  listNewest: async (currentUser?: null | { userId: string }) => {
    const posts = await db.any<PostInfo>(sql`
      select * from top_posts(${currentUser?.userId ?? null})
    `)
    return posts
  },

  byUser: async (username: string, currentUser?: null | { userId: string }) => {
    const posts = await db.any<PostInfo>(
      sql`
        select * from users_posts(${username}, ${currentUser?.userId ?? null})
        order by "createdAt" desc
      `,
    )
    return posts
  },

  top: async (currentUser?: null | { userId: string }) => {
    const posts = await db.any<PostInfo>(
      sql`select * from top_posts(${currentUser?.userId ?? null})`,
    )
    return posts
  },

  rawData: async (postId: string, owner: { userId: string }) => {
    const post = await db.maybeOne<{
      postId: string
      title: string
      body: string
      tags: string
    }>(sql`
      select
        post_id,
        title,
        body,
        array_to_string(tags, ', ') as tags
      from posts
      where
        post_id = ${postId} and user_id = ${owner.userId}
    `)
    return post
  },

  withComments: async ({
    postId,
    currentUser,
  }: {
    postId: string
    currentUser?: null | { userId: string }
  }) => {
    // select * from get_post_with_comments(:postId, :currentUser)
    const post = await db.maybeOne<PostInfo & { comments: CommentInfo[] }>(
      sql`select * from get_post_with_comments(${postId}, ${currentUser?.userId ?? null})`,
    )
    return post
  },
}

export const Comments = {
  create: async ({
    postId,
    body,
    userId,
    parentId,
  }: {
    userId: string
    body: string
    postId: string
    parentId: string | null
  }): Promise<string> => {
    const { commentId } = await db.one<{ commentId: string }>(sql`
      select * from create_comment(
        ${postId},
        ${body},
        ${userId},
        ${parentId}
      ) as "commentId"
    `)
    return commentId
  },

  update: async ({
    body,
    userId,
    commentId,
  }: {
    userId: string
    body: string
    commentId: string
  }): Promise<boolean> => {
    const result = await db.query(sql`
      update posts_comments
      set body = ${body}
      where user_id = ${userId} and comment_id = ${commentId}
    `)
    return Boolean(result.rowCount)
  },

  vote: async ({
    commentId,
    vote,
    currentUser,
  }: {
    commentId: string
    vote: 'down' | 'up' | 'null'
    currentUser: { userId: string }
  }) => {
    // await db.any(sql`
    //   merge into comments_votes cv
    //   using (values(${currentUser.userId}, ${commentId}, ${vote})) as nv (user_id, comment_id, vote) 
    //      on (cv.user_id = nv.user_id and cv.comment_id = nv.comment_id)
    //   when not matched then
    //     insert (user_id, comment_id, vote) values (nv.user_id, nv.comment_id, nv.vote)
    //   when matched and nv.vote is not null then
    //     update set vote = nv.vote
    //   when matched and nv.vote is null then
    //     delete
    // `)
    if (vote === 'null') {
      await db.any(sql`
        delete from comments_votes
        where user_id = ${currentUser.userId} and comment_id = ${commentId}
      `)
    } else {
      await db.any(sql`
        insert into comments_votes (user_id, comment_id, vote)
        values (${currentUser.userId}, ${commentId}, ${vote})
        on conflict (user_id, comment_id) do update set vote = ${vote}
      `)
    }
  },

  delete: async ({
    commentId,
    userId,
  }: {
    userId: string
    commentId: string
  }): Promise<boolean> => {
    try {
      const result = await db.query(sql`
        delete from posts_comments
        where comment_id = ${commentId} and user_id = ${userId}
      `)
      return Boolean(result.rowCount)
    } catch (e) {
      if (! (e instanceof SlonikError)) throw e
      if (e?.originalError?.constraint === 'posts_comments_parent_id_fkey') {
        await db.query(sql`
          update posts_comments
          set (body, user_id) = ('[deleted]', null)
          where comment_id = ${commentId} and user_id = ${userId}
        `)
        return true
      }
      console.error('error', e)
      return false
    }
  },
}

export const Users = {
  register: async ({
    username,
    email,
    password,
  }: {
    username: string
    email: string | null
    password: string
  }): Promise<null | string> => {
    const { register: userId } = await db.one<{ register: string }>(
      sql`select register(${username}, ${password}, ${email})`,
    )
    return userId
  },

  login: async ({
    username,
    password,
  }: {
    username: string
    password: string
  }): Promise<null | { userId: string | null }> => {
    const user = await db.maybeOne<{ userId: string }>(
      sql`select login(${username}, ${password}) as "userId"`,
    )
    return user
  },

  updateProfile: async (
    userId: string,
    patch: Partial<{
      avatar_url: string
      username: string
      new_email: string
      old_password: string
      new_password: string
    }>,
    sessionId: string,
  ) => {
    const result = await db.maybeOne<{ result: string[] }>(sql`
      select update_profile(
        ${userId},
        ${sql.json(patch)},
        ${sessionId}
      ) as result
    `)
    return result
  },

  emails: async (userId: string) => {
    return await db.any<{
      email: string
      isVerified: boolean
      isPrimary: boolean
    }>(sql`
      select
        email,
        is_verified,
        is_primary
      from user_emails
      where user_id = ${userId}
    `)
  },
}

export const Tags = {
  top: async () => {
    return await db.any<{ tag: undefined | null; count: string | null; }>(sql`select * from top_tags`)
  },
}

