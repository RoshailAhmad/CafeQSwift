package com.smartcafe.repository;

import com.smartcafe.db.Database;
import com.smartcafe.model.User;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Optional;

public class UserRepository extends JdbcRepositorySupport {
    public UserRepository(Database database) {
        super(database);
    }

    public Optional<User> findByEmail(String email) {
        return queryOne("SELECT id, name, email, password, role FROM users WHERE email = ?", this::mapUser, email);
    }

    public Optional<User> findByEmailAndPassword(String email, String password) {
        return queryOne("SELECT id, name, email, password, role FROM users WHERE email = ? AND password = ?",
                this::mapUser, email, password);
    }

    public boolean existsByEmail(String email) {
        return findByEmail(email).isPresent();
    }

    public void save(User user) {
        int updated = update("UPDATE users SET name = ?, email = ?, password = ?, role = ? WHERE id = ?",
                user.getName(), user.getEmail(), user.getPassword(), user.getRole(), user.getId());
        if (updated == 0) {
            update("INSERT INTO users (id, name, email, password, role) VALUES (?, ?, ?, ?, ?)",
                    user.getId(), user.getName(), user.getEmail(), user.getPassword(), user.getRole());
        }
    }

    private User mapUser(ResultSet rs) throws SQLException {
        return new User(rs.getString("id"), rs.getString("name"), rs.getString("email"),
                rs.getString("password"), rs.getString("role"));
    }
}
